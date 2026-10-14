-- ============================================================================
-- WAYBILL · Finance and accounting
--
-- A real double-entry ledger, not a reporting veneer. Every invoice, bill,
-- payment, expense and fuel fill posts a balanced journal entry, which is what
-- makes a trial balance and a balance sheet mean anything.
--
-- The rule enforced throughout: a posted entry must balance to the cent, and a
-- posted entry is never edited — it is reversed. That is the same commitment
-- the partner ledger makes, applied to the books.
-- ============================================================================

create type account_type   as enum ('asset','liability','equity','income','expense');
create type normal_side    as enum ('debit','credit');
create type journal_source as enum (
  'manual','invoice','credit_note','supplier_bill','payment_received',
  'payment_made','payroll','fuel','expense','depreciation','opening_balance',
  'adjustment','partner'
);
create type journal_status as enum ('draft','posted','void');
create type bill_status    as enum ('draft','pending','approved','rejected');
create type pay_status     as enum ('unpaid','partial','paid');
create type po_status      as enum ('inquiry','submitted','approved','rejected','ordered','partial','received','cancelled');
create type quote_status   as enum ('draft','sent','accepted','rejected','expired','revised');

-- ---------------------------------------------------------------------------
-- Chart of accounts
-- ---------------------------------------------------------------------------
create table accounts (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  code        text not null,
  name        text not null,
  type        account_type not null,
  side        normal_side not null,
  parent_code text,
  is_header   boolean not null default false,
  is_system   boolean not null default false,
  vat_rate    numeric(5,2),
  description text,
  is_active   boolean not null default true,
  deleted_at  timestamptz,
  void_reason text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, code)
);
create index on accounts (tenant_id, type, code);
create trigger accounts_touch before update on accounts
  for each row execute function touch_updated_at();

-- Audit accounts a tenant creates or edits themselves, but not the standard
-- chart seeded at provisioning: forty-nine system rows on day one would bury
-- the one line that matters, and nobody needs to be accountable for reference
-- data the platform wrote. The provisioning event itself is still logged.
create trigger accounts_audit after insert or update on accounts
  for each row when (new.is_system = false)
  execute function write_audit();

-- ---------------------------------------------------------------------------
-- Journal
-- ---------------------------------------------------------------------------
create table journal_entries (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  entry_no    text not null,
  entry_date  date not null default current_date,
  source      journal_source not null default 'manual',
  status      journal_status not null default 'draft',
  memo        text,
  reference   text,
  -- what produced this entry, so a figure can always be traced back
  invoice_id  uuid,
  bill_id     uuid,
  payment_id  uuid,
  expense_id  uuid,
  fuel_id     uuid,
  trip_id     uuid,
  reverses_id uuid,
  total_debit  numeric(14,2) not null default 0,
  total_credit numeric(14,2) not null default 0,
  posted_at   timestamptz,
  posted_by   uuid references auth.users(id),
  deleted_at  timestamptz,
  void_reason text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, entry_no),
  constraint je_invoice_fk foreign key (tenant_id, invoice_id) references invoices (tenant_id, id) on delete set null,
  constraint je_payment_fk foreign key (tenant_id, payment_id) references payments (tenant_id, id) on delete set null,
  constraint je_expense_fk foreign key (tenant_id, expense_id) references expenses (tenant_id, id) on delete set null,
  constraint je_fuel_fk    foreign key (tenant_id, fuel_id)    references fuel_logs (tenant_id, id) on delete set null,
  constraint je_trip_fk    foreign key (tenant_id, trip_id)    references trips (tenant_id, id) on delete set null,
  constraint je_reverses_fk foreign key (tenant_id, reverses_id) references journal_entries (tenant_id, id)
);
create index on journal_entries (tenant_id, entry_date desc);
create index on journal_entries (tenant_id, source, status);
select attach_standard_triggers('journal_entries');

create table journal_lines (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  entry_id    uuid not null,
  account_id  uuid not null,
  debit       numeric(14,2) not null default 0,
  credit      numeric(14,2) not null default 0,
  memo        text,
  -- dimensions, so the ledger can answer "which truck" as well as "which account"
  vehicle_id  uuid,
  driver_id   uuid,
  customer_id uuid,
  vendor_id   uuid,
  trip_id     uuid,
  sort_order  int not null default 0,
  unique (tenant_id, id),
  constraint jl_entry_fk    foreign key (tenant_id, entry_id)   references journal_entries (tenant_id, id) on delete cascade,
  constraint jl_account_fk  foreign key (tenant_id, account_id) references accounts (tenant_id, id),
  constraint jl_vehicle_fk  foreign key (tenant_id, vehicle_id) references vehicles (tenant_id, id),
  constraint jl_driver_fk   foreign key (tenant_id, driver_id)  references drivers (tenant_id, id),
  constraint jl_customer_fk foreign key (tenant_id, customer_id) references customers (tenant_id, id),
  constraint jl_vendor_fk   foreign key (tenant_id, vendor_id)  references vendors (tenant_id, id),
  constraint jl_trip_fk     foreign key (tenant_id, trip_id)    references trips (tenant_id, id) on delete set null,
  constraint jl_one_side check (
    (debit >= 0 and credit >= 0) and not (debit > 0 and credit > 0)
  )
);
create index on journal_lines (tenant_id, entry_id);
create index on journal_lines (tenant_id, account_id);

-- Keep the header totals in step with the lines, always.
create or replace function sync_entry_totals() returns trigger
language plpgsql as $$
declare v_entry uuid; d numeric(14,2); c numeric(14,2);
begin
  v_entry := coalesce(new.entry_id, old.entry_id);
  select coalesce(sum(debit),0), coalesce(sum(credit),0) into d, c
  from journal_lines where entry_id = v_entry;
  update journal_entries set total_debit = d, total_credit = c where id = v_entry;
  return null;
end $$;

create trigger journal_lines_totals
  after insert or update or delete on journal_lines
  for each row execute function sync_entry_totals();

-- A posted entry must balance, and cannot be amended afterwards.
create or replace function guard_posted_entry() returns trigger
language plpgsql as $$
begin
  if new.status = 'posted' then
    if round(new.total_debit, 2) <> round(new.total_credit, 2) then
      raise exception 'Entry does not balance: debits %, credits %',
        new.total_debit, new.total_credit using errcode = 'check_violation';
    end if;
    if new.total_debit = 0 then
      raise exception 'Cannot post an empty entry' using errcode = 'check_violation';
    end if;
    perform assert_period_open(new.tenant_id, new.entry_date);
  end if;

  if TG_OP = 'UPDATE' and old.status = 'posted'
     and new.status = 'posted'
     and (new.entry_date, new.total_debit, new.total_credit)
         is distinct from (old.entry_date, old.total_debit, old.total_credit) then
    raise exception 'A posted entry cannot be changed. Reverse it and post a correction.'
      using errcode = 'check_violation';
  end if;

  if new.status = 'posted' and old.status is distinct from 'posted' then
    new.posted_at := now();
    new.posted_by := auth.uid();
  end if;
  return new;
end $$;

create trigger journal_entries_guard
  before insert or update on journal_entries
  for each row execute function guard_posted_entry();

create or replace function next_journal_no(p_tenant uuid) returns text
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  select count(*) + 1 into n from journal_entries where tenant_id = p_tenant;
  return 'JE-' || to_char(now(),'YYMM') || '-' || lpad(n::text, 4, '0');
end $$;

-- ---------------------------------------------------------------------------
-- Supplier bills — the payables side, mirroring invoices
-- ---------------------------------------------------------------------------
create table supplier_bills (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references tenants(id) on delete cascade,
  bill_no       text not null,
  vendor_id     uuid not null,
  vendor_ref    text,
  bill_date     date not null default current_date,
  due_date      date not null default (current_date + 30),
  vehicle_id    uuid,
  trip_id       uuid,
  description   text,
  subtotal      numeric(14,2) not null default 0,
  tax_rate      numeric(5,2) not null default 0,
  tax_amount    numeric(14,2) not null default 0,
  total         numeric(14,2) not null default 0,
  paid_amount   numeric(14,2) not null default 0,
  status        bill_status not null default 'pending',
  payment_status pay_status not null default 'unpaid',
  approved_by   uuid references auth.users(id),
  approved_at   timestamptz,
  rejection_reason text,
  file_path     text,
  deleted_at    timestamptz,
  void_reason   text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, bill_no),
  constraint bills_vendor_fk  foreign key (tenant_id, vendor_id)  references vendors (tenant_id, id),
  constraint bills_vehicle_fk foreign key (tenant_id, vehicle_id) references vehicles (tenant_id, id),
  constraint bills_trip_fk    foreign key (tenant_id, trip_id)    references trips (tenant_id, id) on delete set null
);
create index on supplier_bills (tenant_id, payment_status, due_date);
create index on supplier_bills (tenant_id, status);
select attach_standard_triggers('supplier_bills');

alter table journal_entries
  add constraint je_bill_fk foreign key (tenant_id, bill_id) references supplier_bills (tenant_id, id) on delete set null;

create table bill_lines (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  bill_id     uuid not null,
  account_id  uuid,
  description text not null,
  quantity    numeric(12,2) not null default 1,
  unit_price  numeric(14,2) not null default 0,
  amount      numeric(14,2) not null default 0,
  sort_order  int not null default 0,
  unique (tenant_id, id),
  constraint bill_lines_bill_fk    foreign key (tenant_id, bill_id)    references supplier_bills (tenant_id, id) on delete cascade,
  constraint bill_lines_account_fk foreign key (tenant_id, account_id) references accounts (tenant_id, id)
);
create index on bill_lines (tenant_id, bill_id);

create table bill_payments (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  bill_id     uuid not null,
  paid_on     date not null default current_date,
  amount      numeric(14,2) not null check (amount > 0),
  method      text not null default 'bank',
  reference   text,
  note        text,
  deleted_at  timestamptz,
  void_reason text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (tenant_id, id),
  constraint bill_payments_bill_fk foreign key (tenant_id, bill_id) references supplier_bills (tenant_id, id) on delete cascade
);
select attach_standard_triggers('bill_payments');

create or replace function apply_bill_payment() returns trigger
language plpgsql as $$
declare v_total numeric(14,2); v_paid numeric(14,2);
begin
  select total into v_total from supplier_bills where id = new.bill_id;
  select coalesce(sum(amount),0) into v_paid
    from bill_payments where bill_id = new.bill_id and deleted_at is null;
  -- Every branch here is a literal, so the CASE resolves to text and Postgres
  -- will not implicitly cast it to the enum. One explicit cast fixes it.
  update supplier_bills set
    paid_amount = v_paid,
    payment_status = (case when v_paid >= v_total then 'paid'
                           when v_paid > 0 then 'partial'
                           else 'unpaid' end)::pay_status
  where id = new.bill_id;
  return null;
end $$;

create trigger bill_payments_apply
  after insert or update on bill_payments
  for each row execute function apply_bill_payment();

-- ---------------------------------------------------------------------------
-- Purchase orders
-- ---------------------------------------------------------------------------
create table purchase_orders (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references tenants(id) on delete cascade,
  po_no         text not null,
  vendor_id     uuid not null,
  ordered_on    date not null default current_date,
  expected_on   date,
  received_on   date,
  vehicle_id    uuid,
  status        po_status not null default 'inquiry',
  subtotal      numeric(14,2) not null default 0,
  tax_amount    numeric(14,2) not null default 0,
  total         numeric(14,2) not null default 0,
  notes         text,
  deleted_at    timestamptz,
  void_reason   text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, po_no),
  constraint po_vendor_fk  foreign key (tenant_id, vendor_id)  references vendors (tenant_id, id),
  constraint po_vehicle_fk foreign key (tenant_id, vehicle_id) references vehicles (tenant_id, id)
);
create index on purchase_orders (tenant_id, status, ordered_on desc);
select attach_standard_triggers('purchase_orders');

create table po_lines (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  po_id       uuid not null,
  description text not null,
  quantity    numeric(12,2) not null default 1,
  unit_price  numeric(14,2) not null default 0,
  amount      numeric(14,2) not null default 0,
  received_qty numeric(12,2) not null default 0,
  sort_order  int not null default 0,
  unique (tenant_id, id),
  constraint po_lines_po_fk foreign key (tenant_id, po_id) references purchase_orders (tenant_id, id) on delete cascade
);
create index on po_lines (tenant_id, po_id);

-- ---------------------------------------------------------------------------
-- Quotations — the pipeline in front of a trip
-- ---------------------------------------------------------------------------
create table quotations (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references tenants(id) on delete cascade,
  quote_no      text not null,
  customer_id   uuid not null,
  issued_on     date not null default current_date,
  valid_until   date not null default (current_date + 14),
  origin        text,
  destination   text,
  cargo_type    text,
  status        quote_status not null default 'draft',
  subtotal      numeric(14,2) not null default 0,
  tax_amount    numeric(14,2) not null default 0,
  total         numeric(14,2) not null default 0,
  decided_on    date,
  lost_reason   text,
  notes         text,
  converted_trip_id uuid,
  deleted_at    timestamptz,
  void_reason   text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, quote_no),
  constraint quotes_customer_fk foreign key (tenant_id, customer_id) references customers (tenant_id, id),
  constraint quotes_trip_fk     foreign key (tenant_id, converted_trip_id) references trips (tenant_id, id) on delete set null
);
create index on quotations (tenant_id, status, issued_on desc);
select attach_standard_triggers('quotations');

create table quotation_lines (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  quote_id    uuid not null,
  description text not null,
  quantity    numeric(12,2) not null default 1,
  unit_price  numeric(14,2) not null default 0,
  amount      numeric(14,2) not null default 0,
  sort_order  int not null default 0,
  unique (tenant_id, id),
  constraint quote_lines_quote_fk foreign key (tenant_id, quote_id) references quotations (tenant_id, id) on delete cascade
);
create index on quotation_lines (tenant_id, quote_id);
