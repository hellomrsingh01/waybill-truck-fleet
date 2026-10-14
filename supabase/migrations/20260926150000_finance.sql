-- ============================================================================
-- WAYBILL · Finance
-- Expenses with approval, the driver cash float, fuel with anomaly detection,
-- invoicing gated on proof of delivery, payments, vendors and payables.
-- ============================================================================

create type expense_status as enum ('draft','submitted','approved','rejected');
create type pay_method     as enum ('cash_float','company_card','bank','credit','owner_paid');
create type invoice_status as enum ('draft','sent','part_paid','paid','overdue','void');
create type fine_status    as enum ('open','assigned','disputed','paid','waived');

-- ---------------------------------------------------------------------------
-- Vendors / suppliers
-- ---------------------------------------------------------------------------
create table vendors (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  code        text not null,
  name        text not null,
  category    text not null default 'general',
  contact_name text,
  phone       text,
  email       citext,
  tax_number  text,
  payment_terms_days int not null default 30,
  is_carrier  boolean not null default false,
  notes       text,
  deleted_at  timestamptz,
  void_reason text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, code)
);
select attach_standard_triggers('vendors');

-- ---------------------------------------------------------------------------
-- Expense categories — configurable per tenant
-- ---------------------------------------------------------------------------
create table expense_categories (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references tenants(id) on delete cascade,
  code       text not null,
  label      text not null,
  is_overhead boolean not null default false,
  sort_order int not null default 0,
  unique (tenant_id, id),
  unique (tenant_id, code)
);

-- ---------------------------------------------------------------------------
-- Expenses
-- ---------------------------------------------------------------------------
create table expenses (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references tenants(id) on delete cascade,
  category_id  uuid,
  trip_id      uuid,
  vehicle_id   uuid,
  driver_id    uuid,
  vendor_id    uuid,
  spent_on     date not null default current_date,
  description  text not null,
  amount       numeric(14,2) not null check (amount >= 0),
  currency     char(3) not null default 'AED',
  fx_rate      numeric(14,6) not null default 1,
  base_amount  numeric(14,2) generated always as (round(amount * fx_rate, 2)) stored,
  method       pay_method not null default 'cash_float',
  receipt_path text,
  status       expense_status not null default 'submitted',
  approved_by  uuid references auth.users(id),
  approved_at  timestamptz,
  rejection_reason text,
  submitted_by uuid references auth.users(id),
  deleted_at   timestamptz,
  void_reason  text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (tenant_id, id),
  constraint expenses_category_fk foreign key (tenant_id, category_id) references expense_categories (tenant_id, id),
  constraint expenses_trip_fk     foreign key (tenant_id, trip_id)     references trips    (tenant_id, id) on delete set null,
  constraint expenses_vehicle_fk  foreign key (tenant_id, vehicle_id)  references vehicles (tenant_id, id),
  constraint expenses_driver_fk   foreign key (tenant_id, driver_id)   references drivers  (tenant_id, id),
  constraint expenses_vendor_fk   foreign key (tenant_id, vendor_id)   references vendors  (tenant_id, id)
);
create index on expenses (tenant_id, spent_on desc) where deleted_at is null;
create index on expenses (tenant_id, status) where deleted_at is null;
create index on expenses (tenant_id, trip_id);
create index on expenses (tenant_id, driver_id, spent_on desc);
select attach_standard_triggers('expenses');

-- An expense over the tenant threshold with no receipt cannot be approved.
create or replace function enforce_receipt_rule() returns trigger
language plpgsql as $$
declare v_threshold numeric(14,2);
begin
  if new.status = 'approved' then
    select receipt_threshold into v_threshold from tenants where id = new.tenant_id;
    if new.amount > v_threshold and coalesce(new.receipt_path,'') = '' then
      raise exception 'A receipt is required to approve an expense over %', v_threshold
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end $$;

create trigger expenses_receipt_rule before insert or update on expenses
  for each row execute function enforce_receipt_rule();

-- ---------------------------------------------------------------------------
-- Driver cash float — advances out, approved cash spend in, balance maintained
-- ---------------------------------------------------------------------------
create type float_kind as enum ('advance','expense','return','adjustment','deduction');

create table driver_float (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  driver_id   uuid not null,
  kind        float_kind not null,
  amount      numeric(14,2) not null,
  balance_after numeric(14,2) not null default 0,
  trip_id     uuid,
  expense_id  uuid,
  note        text,
  occurred_on date not null default current_date,
  created_by  uuid references auth.users(id),
  deleted_at  timestamptz,
  void_reason text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (tenant_id, id),
  constraint driver_float_driver_fk  foreign key (tenant_id, driver_id)  references drivers  (tenant_id, id) on delete cascade,
  constraint driver_float_trip_fk    foreign key (tenant_id, trip_id)    references trips    (tenant_id, id) on delete set null,
  constraint driver_float_expense_fk foreign key (tenant_id, expense_id) references expenses (tenant_id, id) on delete set null
);
create index on driver_float (tenant_id, driver_id, occurred_on desc);
select attach_standard_triggers('driver_float');

create or replace function apply_float_movement() returns trigger
language plpgsql as $$
declare v_bal numeric(14,2);
begin
  select float_balance into v_bal from drivers where id = new.driver_id for update;
  -- advances increase what the driver holds; spending and returns reduce it
  v_bal := v_bal + case when new.kind = 'advance' then new.amount
                        when new.kind = 'adjustment' then new.amount
                        else -new.amount end;
  update drivers set float_balance = v_bal where id = new.driver_id;
  new.balance_after := v_bal;
  return new;
end $$;

create trigger driver_float_apply before insert on driver_float
  for each row execute function apply_float_movement();

-- ---------------------------------------------------------------------------
-- Fuel — each vehicle builds its own baseline, and outliers surface
-- ---------------------------------------------------------------------------
create table fuel_logs (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references tenants(id) on delete cascade,
  vehicle_id   uuid not null,
  driver_id    uuid,
  trip_id      uuid,
  filled_at    timestamptz not null default now(),
  litres       numeric(10,2) not null check (litres > 0),
  unit_price   numeric(10,3) not null default 0,
  amount       numeric(14,2) not null default 0,
  odometer     numeric(12,1),
  station      text,
  receipt_path text,
  km_since_last    numeric(10,1),
  l_per_100km      numeric(8,2),
  variance_pct     numeric(8,2),
  is_anomaly   boolean not null default false,
  anomaly_note text,
  deleted_at   timestamptz,
  void_reason  text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (tenant_id, id),
  constraint fuel_vehicle_fk foreign key (tenant_id, vehicle_id) references vehicles (tenant_id, id) on delete cascade,
  constraint fuel_driver_fk  foreign key (tenant_id, driver_id)  references drivers  (tenant_id, id),
  constraint fuel_trip_fk    foreign key (tenant_id, trip_id)    references trips    (tenant_id, id) on delete set null
);
create index on fuel_logs (tenant_id, vehicle_id, filled_at desc);
create index on fuel_logs (tenant_id, is_anomaly) where is_anomaly;
select attach_standard_triggers('fuel_logs');

-- Compute consumption against the previous fill and flag deviation from the
-- vehicle's own baseline. Fuel theft rarely announces itself; this is how it shows.
create or replace function score_fuel_log() returns trigger
language plpgsql as $$
declare
  v_prev_odo numeric(12,1);
  v_baseline numeric(6,2);
begin
  select odometer into v_prev_odo
  from fuel_logs
  where vehicle_id = new.vehicle_id and deleted_at is null
    and filled_at < new.filled_at and odometer is not null
  order by filled_at desc limit 1;

  select baseline_l_per_100km into v_baseline from vehicles where id = new.vehicle_id;

  if new.odometer is not null and v_prev_odo is not null and new.odometer > v_prev_odo then
    new.km_since_last := new.odometer - v_prev_odo;
    new.l_per_100km   := round((new.litres / new.km_since_last) * 100, 2);
    if v_baseline is not null and v_baseline > 0 then
      new.variance_pct := round(((new.l_per_100km - v_baseline) / v_baseline) * 100, 2);
      new.is_anomaly   := abs(new.variance_pct) >= 15;
      if new.is_anomaly then
        new.anomaly_note := format('%s%% vs baseline %s L/100km',
          to_char(new.variance_pct,'FM999990.0'), to_char(v_baseline,'FM999990.0'));
      end if;
    end if;
  end if;

  if new.amount = 0 and new.unit_price > 0 then
    new.amount := round(new.litres * new.unit_price, 2);
  end if;
  return new;
end $$;

create trigger fuel_logs_score before insert or update on fuel_logs
  for each row execute function score_fuel_log();

-- ---------------------------------------------------------------------------
-- Invoicing
-- ---------------------------------------------------------------------------
create table invoices (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references tenants(id) on delete cascade,
  invoice_no   text not null,
  customer_id  uuid not null,
  issued_on    date not null default current_date,
  due_on       date not null default (current_date + 30),
  currency     char(3) not null default 'AED',
  subtotal     numeric(14,2) not null default 0,
  tax_rate     numeric(5,2) not null default 0,
  tax_amount   numeric(14,2) not null default 0,
  total        numeric(14,2) not null default 0,
  paid_amount  numeric(14,2) not null default 0,
  status       invoice_status not null default 'draft',
  notes        text,
  sent_at      timestamptz,
  deleted_at   timestamptz,
  void_reason  text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, invoice_no),
  constraint invoices_customer_fk foreign key (tenant_id, customer_id) references customers (tenant_id, id)
);
create index on invoices (tenant_id, status) where deleted_at is null;
create index on invoices (tenant_id, due_on) where deleted_at is null;
select attach_standard_triggers('invoices');

create table invoice_lines (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  invoice_id  uuid not null,
  trip_id     uuid,
  description text not null,
  quantity    numeric(12,2) not null default 1,
  unit_price  numeric(14,2) not null default 0,
  amount      numeric(14,2) not null default 0,
  sort_order  int not null default 0,
  unique (tenant_id, id),
  constraint invoice_lines_invoice_fk foreign key (tenant_id, invoice_id) references invoices (tenant_id, id) on delete cascade,
  constraint invoice_lines_trip_fk    foreign key (tenant_id, trip_id)    references trips    (tenant_id, id) on delete set null
);
create index on invoice_lines (tenant_id, invoice_id);

-- The POD gate: a trip cannot reach an invoice without proof of delivery.
create or replace function enforce_pod_gate() returns trigger
language plpgsql as $$
declare v_missing int;
begin
  if new.status in ('sent','part_paid','paid') then
    select count(*) into v_missing
    from invoice_lines l
    join trips t on t.id = l.trip_id
    where l.invoice_id = new.id
      and coalesce(t.pod_path,'') = '';
    if v_missing > 0 then
      raise exception 'Cannot send this invoice: % trip(s) have no proof of delivery attached', v_missing
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end $$;

create trigger invoices_pod_gate before update on invoices
  for each row execute function enforce_pod_gate();

create table payments (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  invoice_id  uuid not null,
  received_on date not null default current_date,
  amount      numeric(14,2) not null check (amount > 0),
  method      text not null default 'bank',
  reference   text,
  note        text,
  deleted_at  timestamptz,
  void_reason text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (tenant_id, id),
  constraint payments_invoice_fk foreign key (tenant_id, invoice_id) references invoices (tenant_id, id) on delete cascade
);
select attach_standard_triggers('payments');

create or replace function apply_payment() returns trigger
language plpgsql as $$
declare v_total numeric(14,2); v_paid numeric(14,2);
begin
  select total into v_total from invoices where id = new.invoice_id;
  select coalesce(sum(amount),0) into v_paid
    from payments where invoice_id = new.invoice_id and deleted_at is null;
  update invoices set
    paid_amount = v_paid,
    status = case when v_paid >= v_total then 'paid'
                  when v_paid > 0 then 'part_paid'
                  else status end
  where id = new.invoice_id;
  return new;
end $$;

create trigger payments_apply after insert or update on payments
  for each row execute function apply_payment();

-- ---------------------------------------------------------------------------
-- Traffic fines — attributed to whoever was driving at the time
-- ---------------------------------------------------------------------------
create table traffic_fines (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  reference   text,
  plate       text not null,
  occurred_at timestamptz not null,
  location    text,
  offence     text,
  amount      numeric(14,2) not null default 0,
  black_points int not null default 0,
  vehicle_id  uuid,
  driver_id   uuid,
  trip_id     uuid,
  status      fine_status not null default 'open',
  deduct_from_driver boolean not null default true,
  deleted_at  timestamptz,
  void_reason text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (tenant_id, id),
  constraint fines_vehicle_fk foreign key (tenant_id, vehicle_id) references vehicles (tenant_id, id),
  constraint fines_driver_fk  foreign key (tenant_id, driver_id)  references drivers  (tenant_id, id),
  constraint fines_trip_fk    foreign key (tenant_id, trip_id)    references trips    (tenant_id, id) on delete set null
);
create index on traffic_fines (tenant_id, status);
select attach_standard_triggers('traffic_fines');

-- Match a fine to the plate and moment, and therefore to a trip and a driver.
create or replace function attribute_fine() returns trigger
language plpgsql as $$
declare v_vehicle uuid; v_trip uuid; v_driver uuid;
begin
  if new.vehicle_id is null then
    select id into v_vehicle from vehicles
    where tenant_id = new.tenant_id and upper(replace(plate,' ','')) = upper(replace(new.plate,' ',''))
      and deleted_at is null limit 1;
    new.vehicle_id := v_vehicle;
  end if;

  if new.vehicle_id is not null and new.driver_id is null then
    select t.id, t.driver_id into v_trip, v_driver
    from trips t
    where t.tenant_id = new.tenant_id
      and t.vehicle_id = new.vehicle_id
      and t.deleted_at is null
      and new.occurred_at between coalesce(t.accepted_at, t.assigned_at, t.created_at)
                              and coalesce(t.delivered_at, t.pod_at, t.updated_at)
    order by t.created_at desc limit 1;
    new.trip_id   := coalesce(new.trip_id, v_trip);
    new.driver_id := v_driver;
    if v_driver is not null and new.status = 'open' then
      new.status := 'assigned';
    end if;
  end if;
  return new;
end $$;

create trigger traffic_fines_attribute before insert on traffic_fines
  for each row execute function attribute_fine();
