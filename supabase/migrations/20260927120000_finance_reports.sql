-- ============================================================================
-- WAYBILL · Statutory reports and access control for the ledger
-- Every figure below is derived from posted journal lines. Nothing here stores
-- a total, so a report and the ledger cannot disagree.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Trial balance
-- ---------------------------------------------------------------------------
create or replace function trial_balance(p_as_of date default current_date)
returns table (
  code text, name text, type account_type, side normal_side,
  debit numeric, credit numeric, balance numeric
)
language sql stable security invoker set search_path = public as $$
  select a.code, a.name, a.type, a.side,
         coalesce(sum(l.debit), 0)  as debit,
         coalesce(sum(l.credit), 0) as credit,
         case when a.side = 'debit'
              then coalesce(sum(l.debit), 0) - coalesce(sum(l.credit), 0)
              else coalesce(sum(l.credit), 0) - coalesce(sum(l.debit), 0)
         end as balance
  from accounts a
  join journal_lines   l on l.account_id = a.id
  join journal_entries e on e.id = l.entry_id
  where a.deleted_at is null and not a.is_header
    and e.status = 'posted' and e.deleted_at is null
    and e.entry_date <= p_as_of
  group by a.code, a.name, a.type, a.side
  having coalesce(sum(l.debit), 0) <> 0 or coalesce(sum(l.credit), 0) <> 0
  order by a.code;
$$;

-- ---------------------------------------------------------------------------
-- Profit and loss
-- ---------------------------------------------------------------------------
create or replace function profit_and_loss(p_from date, p_to date)
returns table (code text, name text, type account_type, amount numeric)
language sql stable security invoker set search_path = public as $$
  select a.code, a.name, a.type,
         case when a.type = 'income'
              then coalesce(sum(l.credit), 0) - coalesce(sum(l.debit), 0)
              else coalesce(sum(l.debit), 0) - coalesce(sum(l.credit), 0)
         end as amount
  from accounts a
  join journal_lines   l on l.account_id = a.id
  join journal_entries e on e.id = l.entry_id
  where a.deleted_at is null and not a.is_header
    and a.type in ('income','expense')
    and e.status = 'posted' and e.deleted_at is null
    and e.entry_date between p_from and p_to
  group by a.code, a.name, a.type
  having coalesce(sum(l.debit), 0) <> 0 or coalesce(sum(l.credit), 0) <> 0
  order by a.code;
$$;

-- ---------------------------------------------------------------------------
-- Balance sheet. Retained earnings are derived, never stored: everything the
-- income and expense accounts have accumulated to this date.
-- ---------------------------------------------------------------------------
create or replace function balance_sheet(p_as_of date default current_date)
returns table (code text, name text, type account_type, amount numeric)
language sql stable security invoker set search_path = public as $$
  with movements as (
    select a.code, a.name, a.type, a.side,
           coalesce(sum(l.debit), 0) as d, coalesce(sum(l.credit), 0) as c
    from accounts a
    join journal_lines   l on l.account_id = a.id
    join journal_entries e on e.id = l.entry_id
    where a.deleted_at is null and not a.is_header
      and e.status = 'posted' and e.deleted_at is null
      and e.entry_date <= p_as_of
    group by a.code, a.name, a.type, a.side
  )
  select code, name, type,
         case when side = 'debit' then d - c else c - d end as amount
  from movements
  where type in ('asset','liability','equity') and (d <> 0 or c <> 0)
  union all
  select '3400', 'Retained earnings for the period', 'equity'::account_type,
         coalesce(sum(case when type = 'income' then c - d else -(d - c) end), 0)
  from movements where type in ('income','expense')
  order by 1;
$$;

-- ---------------------------------------------------------------------------
-- VAT return
-- ---------------------------------------------------------------------------
create or replace function vat_return(p_from date, p_to date)
returns table (
  net_sales numeric, output_tax numeric,
  net_purchases numeric, input_tax numeric, payable numeric
)
language sql stable security invoker set search_path = public as $$
  with post as (
    select l.*, a.code
    from journal_lines l
    join accounts a on a.id = l.account_id
    join journal_entries e on e.id = l.entry_id
    where e.status = 'posted' and e.deleted_at is null
      and e.entry_date between p_from and p_to
  )
  select
    coalesce((select sum(credit - debit) from post where code in ('4100','4110','4190')), 0),
    coalesce((select sum(credit - debit) from post where code = '2120'), 0),
    coalesce((select sum(debit - credit) from post
               where code like '5%' or code like '6%'), 0),
    coalesce((select sum(debit - credit) from post where code = '1150'), 0),
    coalesce((select sum(credit - debit) from post where code = '2120'), 0)
      - coalesce((select sum(debit - credit) from post where code = '1150'), 0);
$$;

-- ---------------------------------------------------------------------------
-- Account ledger with a running balance
-- ---------------------------------------------------------------------------
create or replace function account_ledger(p_code text, p_from date, p_to date)
returns table (
  entry_date date, entry_no text, memo text, source journal_source,
  debit numeric, credit numeric, running numeric
)
language sql stable security invoker set search_path = public as $$
  select e.entry_date, e.entry_no, coalesce(l.memo, e.memo), e.source,
         l.debit, l.credit,
         sum(case when a.side = 'debit' then l.debit - l.credit else l.credit - l.debit end)
           over (order by e.entry_date, e.entry_no, l.sort_order
                 rows between unbounded preceding and current row)
  from journal_lines l
  join accounts a on a.id = l.account_id
  join journal_entries e on e.id = l.entry_id
  where a.code = p_code and e.status = 'posted' and e.deleted_at is null
    and e.entry_date between p_from and p_to
  order by e.entry_date, e.entry_no;
$$;

-- ---------------------------------------------------------------------------
-- Payables aging — the mirror of receivables_aging
-- ---------------------------------------------------------------------------
create or replace view payables_aging with (security_invoker = true) as
select
  b.id, b.tenant_id, b.bill_no, b.vendor_id, v.name as vendor_name,
  b.bill_date, b.due_date, b.total, b.paid_amount,
  b.total - b.paid_amount as outstanding,
  greatest(current_date - b.due_date, 0) as days_overdue,
  case
    when b.total - b.paid_amount <= 0 then 'paid'
    when current_date <= b.due_date    then 'current'
    when current_date - b.due_date <= 30 then '1-30'
    when current_date - b.due_date <= 60 then '31-60'
    when current_date - b.due_date <= 90 then '61-90'
    else '90+'
  end as bucket
from supplier_bills b
join vendors v on v.id = b.vendor_id
where b.deleted_at is null and b.status <> 'rejected';

-- ---------------------------------------------------------------------------
-- Operating cost analysis, by category and by vehicle
-- ---------------------------------------------------------------------------
create or replace view operating_costs with (security_invoker = true) as
select
  e.id, e.tenant_id, e.spent_on, e.description, e.base_amount as amount,
  e.method, e.status, e.receipt_path is not null as has_receipt,
  c.label as category, c.code as category_code, c.is_overhead,
  v.id as vehicle_id, v.code as vehicle_code, v.plate,
  d.id as driver_id, d.full_name as driver_name,
  t.id as trip_id, t.trip_no,
  ven.name as vendor_name
from expenses e
left join expense_categories c on c.id = e.category_id
left join vehicles v on v.id = e.vehicle_id
left join drivers  d on d.id = e.driver_id
left join trips    t on t.id = e.trip_id
left join vendors  ven on ven.id = e.vendor_id
where e.deleted_at is null;

-- ---------------------------------------------------------------------------
-- Revenue analysis
-- ---------------------------------------------------------------------------
create or replace view revenue_lines with (security_invoker = true) as
select
  i.id, i.tenant_id, i.invoice_no, i.issued_on, i.due_on, i.status,
  i.subtotal, i.tax_amount, i.total, i.paid_amount,
  i.total - i.paid_amount as outstanding,
  c.id as customer_id, c.name as customer_name,
  (select count(*) from invoice_lines l where l.invoice_id = i.id) as line_count,
  (select coalesce(sum(l.amount), 0) from invoice_lines l
     where l.invoice_id = i.id and l.description ilike 'Detention%') as detention
from invoices i
join customers c on c.id = i.customer_id
where i.deleted_at is null and i.status <> 'void';

-- ---------------------------------------------------------------------------
-- Access control for everything added in this release
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'accounts','journal_entries','journal_lines','supplier_bills','bill_lines',
    'bill_payments','purchase_orders','po_lines','quotations','quotation_lines'
  ]
  loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force  row level security', t);
    execute format($p$
      create policy tenant_isolation on %I
        as permissive for all to authenticated
        using      (tenant_id = (select auth_tenant_id()))
        with check (tenant_id = (select auth_tenant_id()))
    $p$, t);
    -- the books are not for drivers or mechanics
    execute format($p$
      create policy finance_only on %I
        as restrictive for all to authenticated
        using      ((select auth_role()) not in ('driver','mechanic'))
        with check ((select auth_role()) not in ('driver','mechanic'))
    $p$, t);
  end loop;
end $$;

-- A posted journal line is never edited or removed through the API; corrections
-- are reversals. The posting functions are SECURITY DEFINER and bypass this.
create policy journal_lines_immutable on journal_lines
  as restrictive for update to authenticated
  using (
    not exists (
      select 1 from journal_entries e
      where e.id = journal_lines.entry_id and e.status = 'posted'
    )
  );

create policy journal_lines_no_delete on journal_lines
  as restrictive for delete to authenticated
  using (
    not exists (
      select 1 from journal_entries e
      where e.id = journal_lines.entry_id and e.status = 'posted'
    )
  );

-- ---------------------------------------------------------------------------
-- Quotation pipeline.
--
-- "Days left" and "expiring soon" are computed here rather than in the page,
-- because reading the clock during render makes the output depend on when each
-- row happens to be rendered. The database already knows today's date.
-- ---------------------------------------------------------------------------
create or replace view quotation_pipeline with (security_invoker = true) as
select
  q.*,
  c.name as customer_name,
  c.code as customer_code,
  (q.valid_until - current_date) as days_left,
  (q.status = 'sent' and q.valid_until - current_date <= 7) as is_expiring,
  (q.status = 'sent' and q.valid_until < current_date)      as is_lapsed
from quotations q
join customers c on c.id = q.customer_id
where q.deleted_at is null;
