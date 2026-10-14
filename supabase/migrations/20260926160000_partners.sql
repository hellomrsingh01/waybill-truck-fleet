-- ============================================================================
-- WAYBILL · Partner ledger and governance
--
-- The reason this product exists. Two or more partners who cannot each be
-- present all the time need a record neither of them can quietly change.
-- Nothing here is a reporting nicety — it is a set of constraints:
--   · months close only when every partner approves
--   · a closed month rejects writes outright, at the database
--   · corrections after close are reversing entries, never edits
--   · every partner sees one set of numbers, and the same audit trail
-- ============================================================================

create type period_status  as enum ('open','pending_approval','closed');
create type partner_txn    as enum ('capital_in','capital_out','drawing','profit_share','adjustment');
create type dispute_status as enum ('open','answered','resolved','withdrawn');

-- ---------------------------------------------------------------------------
-- Partners
-- ---------------------------------------------------------------------------
create table partners (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null references tenants(id) on delete cascade,
  profile_id     uuid references profiles(id) on delete set null,
  name           text not null,
  email          citext,
  phone          text,
  ownership_pct  numeric(6,3) not null default 0 check (ownership_pct >= 0 and ownership_pct <= 100),
  monthly_salary numeric(14,2) not null default 0,
  joined_on      date,
  is_active      boolean not null default true,
  deleted_at     timestamptz,
  void_reason    text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (tenant_id, id)
);
create index on partners (tenant_id) where deleted_at is null;
select attach_standard_triggers('partners');

-- ---------------------------------------------------------------------------
-- Accounting periods
-- ---------------------------------------------------------------------------
create table periods (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  year        int not null,
  month       int not null check (month between 1 and 12),
  status      period_status not null default 'open',
  starts_on   date not null,
  ends_on     date not null,
  revenue     numeric(14,2) not null default 0,
  expenses    numeric(14,2) not null default 0,
  net_profit  numeric(14,2) not null default 0,
  unreceipted numeric(14,2) not null default 0,
  closed_at   timestamptz,
  closed_by   uuid references auth.users(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, year, month)
);
create index on periods (tenant_id, year desc, month desc);
create trigger periods_touch before update on periods
  for each row execute function touch_updated_at();

-- Every partner must sign off before a period closes. One row per partner.
create table period_approvals (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  period_id   uuid not null,
  partner_id  uuid not null,
  approved    boolean,
  approved_at timestamptz,
  comment     text,
  created_at  timestamptz not null default now(),
  unique (tenant_id, id),
  unique (period_id, partner_id),
  constraint period_approvals_period_fk  foreign key (tenant_id, period_id)  references periods  (tenant_id, id) on delete cascade,
  constraint period_approvals_partner_fk foreign key (tenant_id, partner_id) references partners (tenant_id, id) on delete cascade
);

-- ---------------------------------------------------------------------------
-- The lock. A closed month refuses writes — this is the whole point.
-- ---------------------------------------------------------------------------
create or replace function assert_period_open(p_tenant uuid, p_on date) returns void
language plpgsql stable as $$
declare v_status period_status;
begin
  if p_on is null then return; end if;
  select status into v_status from periods
  where tenant_id = p_tenant and year = extract(year from p_on)::int
                             and month = extract(month from p_on)::int;
  if v_status = 'closed' then
    raise exception 'Period % is closed. Post a dated correction instead of editing history.',
      to_char(p_on,'Mon YYYY') using errcode = 'check_violation';
  end if;
end $$;

-- PL/pgSQL resolves every field reference in an expression regardless of which
-- CASE branch runs, so the date column is read generically rather than named.
create or replace function guard_closed_period() returns trigger
language plpgsql as $$
declare
  v_col  text;
  v_date date;
begin
  v_col := case TG_TABLE_NAME
             when 'expenses'     then 'spent_on'
             when 'payments'     then 'received_on'
             when 'invoices'     then 'issued_on'
             when 'fuel_logs'    then 'filled_at'
             when 'driver_float' then 'occurred_on'
           end;
  if v_col is null then return new; end if;

  v_date := (to_jsonb(new) ->> v_col)::date;
  perform assert_period_open(new.tenant_id, v_date);

  if TG_OP = 'UPDATE' then
    perform assert_period_open(old.tenant_id, (to_jsonb(old) ->> v_col)::date);
  end if;
  return new;
end $$;

create trigger expenses_period_guard     before insert or update on expenses     for each row execute function guard_closed_period();
create trigger payments_period_guard     before insert or update on payments     for each row execute function guard_closed_period();
create trigger invoices_period_guard     before insert or update on invoices     for each row execute function guard_closed_period();
create trigger fuel_logs_period_guard    before insert or update on fuel_logs    for each row execute function guard_closed_period();
create trigger driver_float_period_guard before insert or update on driver_float for each row execute function guard_closed_period();

-- ---------------------------------------------------------------------------
-- Partner transactions — capital in and out, drawings, profit allocations
-- ---------------------------------------------------------------------------
create table partner_transactions (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  partner_id  uuid not null,
  period_id   uuid,
  kind        partner_txn not null,
  amount      numeric(14,2) not null,
  occurred_on date not null default current_date,
  note        text,
  is_reversal boolean not null default false,
  reverses_id uuid,
  created_by  uuid references auth.users(id),
  deleted_at  timestamptz,
  void_reason text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (tenant_id, id),
  constraint partner_txn_partner_fk foreign key (tenant_id, partner_id) references partners (tenant_id, id) on delete cascade,
  constraint partner_txn_period_fk  foreign key (tenant_id, period_id)  references periods  (tenant_id, id),
  constraint partner_txn_reverses_fk foreign key (tenant_id, reverses_id) references partner_transactions (tenant_id, id)
);
create index on partner_transactions (tenant_id, partner_id, occurred_on desc);
select attach_standard_triggers('partner_transactions');

-- ---------------------------------------------------------------------------
-- Disputes — a partner flags an entry. Nothing is removed; the disagreement
-- itself becomes part of the record.
-- ---------------------------------------------------------------------------
create table entry_disputes (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  table_name  text not null,
  record_id   uuid not null,
  raised_by   uuid references auth.users(id),
  raised_name text,
  reason      text not null,
  status      dispute_status not null default 'open',
  response    text,
  responded_by uuid references auth.users(id),
  responded_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (tenant_id, id)
);
create index on entry_disputes (tenant_id, status);
create index on entry_disputes (tenant_id, table_name, record_id);
create trigger entry_disputes_touch before update on entry_disputes
  for each row execute function touch_updated_at();

-- ---------------------------------------------------------------------------
-- Period figures, computed from the underlying records rather than typed.
-- ---------------------------------------------------------------------------
create or replace function compute_period(p_tenant uuid, p_year int, p_month int)
returns table (revenue numeric, expenses numeric, net_profit numeric, unreceipted numeric)
language sql stable security definer set search_path = public as $$
  with bounds as (
    select make_date(p_year, p_month, 1) as s,
           (make_date(p_year, p_month, 1) + interval '1 month - 1 day')::date as e
  ),
  rev as (
    select coalesce(sum(i.total), 0) as v
    from invoices i, bounds b
    where i.tenant_id = p_tenant and i.deleted_at is null
      and i.status <> 'void' and i.issued_on between b.s and b.e
  ),
  exp as (
    select coalesce(sum(e.base_amount), 0) as v,
           coalesce(sum(e.base_amount) filter (
             where coalesce(e.receipt_path,'') = ''
               and e.amount > (select receipt_threshold from tenants where id = p_tenant)
           ), 0) as unreceipted
    from expenses e, bounds b
    where e.tenant_id = p_tenant and e.deleted_at is null
      and e.status = 'approved' and e.spent_on between b.s and b.e
  ),
  -- Fuel is logged separately from expenses, but it is unquestionably a cost.
  -- Leaving it out here would flatter the P&L by the single largest variable item.
  fuel as (
    select coalesce(sum(f.amount), 0) as v
    from fuel_logs f, bounds b
    where f.tenant_id = p_tenant and f.deleted_at is null
      and f.filled_at::date between b.s and b.e
  )
  select rev.v,
         exp.v + fuel.v,
         rev.v - exp.v - fuel.v,
         exp.unreceipted
  from rev, exp, fuel;
$$;

-- Refresh a period's stored totals and open it for approval.
create or replace function submit_period_for_approval(p_tenant uuid, p_year int, p_month int)
returns periods
language plpgsql security invoker set search_path = public as $$
declare
  p periods;
  f record;
begin
  select * into f from compute_period(p_tenant, p_year, p_month);

  insert into periods (tenant_id, year, month, starts_on, ends_on,
                       revenue, expenses, net_profit, unreceipted, status)
  values (p_tenant, p_year, p_month,
          make_date(p_year, p_month, 1),
          (make_date(p_year, p_month, 1) + interval '1 month - 1 day')::date,
          f.revenue, f.expenses, f.net_profit, f.unreceipted, 'pending_approval')
  on conflict (tenant_id, year, month) do update
    set revenue = excluded.revenue,
        expenses = excluded.expenses,
        net_profit = excluded.net_profit,
        unreceipted = excluded.unreceipted,
        status = case when periods.status = 'closed' then 'closed' else 'pending_approval' end
  returning * into p;

  -- one approval slot per active partner
  insert into period_approvals (tenant_id, period_id, partner_id)
  select p_tenant, p.id, pa.id
  from partners pa
  where pa.tenant_id = p_tenant and pa.is_active and pa.deleted_at is null
  on conflict (period_id, partner_id) do nothing;

  return p;
end $$;

-- A partner signs off. When the last one does, the month closes and the
-- profit share is allocated to each partner's ledger automatically.
create or replace function approve_period(p_period uuid, p_approve boolean, p_comment text default null)
returns periods
language plpgsql security invoker set search_path = public, auth as $$
declare
  p          periods;
  v_partner  uuid;
  v_pending  int;
  v_distrib  numeric(14,2);
  r          record;
begin
  select * into p from periods where id = p_period;
  if not found then raise exception 'Period not found'; end if;
  if p.status = 'closed' then raise exception 'This period is already closed'; end if;

  select id into v_partner from partners
  where tenant_id = p.tenant_id and profile_id = auth.uid() and deleted_at is null;
  if v_partner is null then
    raise exception 'Only a partner can approve a period';
  end if;

  update period_approvals
     set approved = p_approve, approved_at = now(), comment = p_comment
   where period_id = p_period and partner_id = v_partner;

  select count(*) into v_pending from period_approvals
   where period_id = p_period and coalesce(approved, false) = false;

  if v_pending = 0 then
    -- Salaries first, then split the remainder by ownership.
    v_distrib := p.net_profit - coalesce(
      (select sum(monthly_salary) from partners
        where tenant_id = p.tenant_id and is_active and deleted_at is null), 0);

    for r in
      select id, ownership_pct, monthly_salary from partners
      where tenant_id = p.tenant_id and is_active and deleted_at is null
    loop
      if r.monthly_salary > 0 then
        insert into partner_transactions (tenant_id, partner_id, period_id, kind, amount, occurred_on, note)
        values (p.tenant_id, r.id, p.id, 'adjustment', r.monthly_salary, p.ends_on,
                'Partner salary for ' || to_char(p.ends_on,'Mon YYYY'));
      end if;
      insert into partner_transactions (tenant_id, partner_id, period_id, kind, amount, occurred_on, note)
      values (p.tenant_id, r.id, p.id, 'profit_share',
              round(v_distrib * r.ownership_pct / 100.0, 2), p.ends_on,
              'Profit share for ' || to_char(p.ends_on,'Mon YYYY'));
    end loop;

    update periods set status = 'closed', closed_at = now(), closed_by = auth.uid()
     where id = p_period returning * into p;
  end if;

  return p;
end $$;

-- Running position per partner: contributed, drawn, earned, and what is owed.
create or replace view partner_statements with (security_invoker = true) as
select
  pa.tenant_id,
  pa.id                as partner_id,
  pa.name,
  pa.ownership_pct,
  coalesce(sum(t.amount) filter (where t.kind = 'capital_in'), 0)   as capital_in,
  coalesce(sum(t.amount) filter (where t.kind = 'capital_out'), 0)  as capital_out,
  coalesce(sum(t.amount) filter (where t.kind = 'drawing'), 0)      as drawings,
  coalesce(sum(t.amount) filter (where t.kind = 'profit_share'), 0) as profit_share,
  coalesce(sum(t.amount) filter (where t.kind = 'adjustment'), 0)   as adjustments,
  coalesce(sum(t.amount) filter (where t.kind = 'capital_in'), 0)
    - coalesce(sum(t.amount) filter (where t.kind = 'capital_out'), 0)
    - coalesce(sum(t.amount) filter (where t.kind = 'drawing'), 0)
    + coalesce(sum(t.amount) filter (where t.kind = 'profit_share'), 0)
    + coalesce(sum(t.amount) filter (where t.kind = 'adjustment'), 0) as balance
from partners pa
left join partner_transactions t
  on t.partner_id = pa.id and t.deleted_at is null
where pa.deleted_at is null
group by pa.tenant_id, pa.id, pa.name, pa.ownership_pct;
