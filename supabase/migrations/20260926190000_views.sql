-- ============================================================================
-- WAYBILL · Reporting views
-- All created with security_invoker so row level security still applies —
-- a view is not a way around tenancy.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Trip margin: the single most valuable number the product produces.
-- Revenue less direct cost less an allocated share of the vehicle's fixed cost.
-- ---------------------------------------------------------------------------
create or replace view trip_margin with (security_invoker = true) as
with direct as (
  select e.trip_id, sum(e.base_amount) as expense_total
  from expenses e
  where e.deleted_at is null and e.status = 'approved'
  group by e.trip_id
),
fuel as (
  select f.trip_id, sum(f.amount) as fuel_total
  from fuel_logs f where f.deleted_at is null group by f.trip_id
)
select
  t.id,
  t.tenant_id,
  t.trip_no,
  t.state,
  t.planned_for,
  t.origin,
  t.destination,
  t.customer_id,
  c.name                                as customer_name,
  t.vehicle_id,
  v.code                                as vehicle_code,
  v.plate                               as vehicle_plate,
  t.driver_id,
  d.full_name                           as driver_name,
  t.distance_km,
  coalesce(t.odo_end - t.odo_start, t.distance_km, 0) as actual_km,
  t.agreed_rate,
  t.card_rate,
  (t.card_rate is not null and t.agreed_rate < t.card_rate) as under_rate,
  t.detention_hours,
  t.detention_charge,
  t.other_charges,
  t.agreed_rate + t.detention_charge + t.other_charges        as revenue,
  coalesce(direct.expense_total, 0)                           as expenses,
  coalesce(fuel.fuel_total, 0)                                as fuel_cost,
  t.carrier_cost,
  -- driver pay attributable to this trip
  coalesce(d.per_trip_rate, 0)
    + coalesce(d.per_km_rate, 0) * coalesce(t.odo_end - t.odo_start, t.distance_km, 0)
                                                              as driver_cost,
  -- fixed vehicle cost apportioned over the days the trip ran
  round(coalesce(v.monthly_depreciation + v.monthly_insurance, 0) / 30.0, 2)
                                                              as fixed_cost,
  (t.agreed_rate + t.detention_charge + t.other_charges)
    - coalesce(direct.expense_total, 0)
    - coalesce(fuel.fuel_total, 0)
    - t.carrier_cost
    - (coalesce(d.per_trip_rate,0) + coalesce(d.per_km_rate,0) * coalesce(t.odo_end - t.odo_start, t.distance_km, 0))
    - round(coalesce(v.monthly_depreciation + v.monthly_insurance, 0) / 30.0, 2)
                                                              as margin
from trips t
left join customers c on c.id = t.customer_id
left join vehicles  v on v.id = t.vehicle_id
left join drivers   d on d.id = t.driver_id
left join direct on direct.trip_id = t.id
left join fuel   on fuel.trip_id  = t.id
where t.deleted_at is null;

-- ---------------------------------------------------------------------------
-- Vehicle profit and loss, and cost per kilometre
-- ---------------------------------------------------------------------------
create or replace view vehicle_pnl with (security_invoker = true) as
select
  v.id,
  v.tenant_id,
  v.code,
  v.plate,
  v.kind,
  v.status,
  v.odometer,
  count(m.id) filter (where m.id is not null)        as trip_count,
  coalesce(sum(m.revenue), 0)                        as revenue,
  coalesce(sum(m.expenses + m.fuel_cost + m.driver_cost), 0) as direct_cost,
  coalesce(sum(m.margin), 0)                         as margin,
  coalesce(sum(m.actual_km), 0)                      as total_km,
  case when coalesce(sum(m.actual_km), 0) > 0
       then round(coalesce(sum(m.expenses + m.fuel_cost + m.driver_cost), 0) / sum(m.actual_km), 2)
       else null end                                 as cost_per_km,
  coalesce((select sum(mt.parts_cost + mt.labour_cost) from maintenance mt
            where mt.vehicle_id = v.id and mt.deleted_at is null), 0) as maintenance_cost
from vehicles v
left join trip_margin m on m.vehicle_id = v.id
where v.deleted_at is null
group by v.id, v.tenant_id, v.code, v.plate, v.kind, v.status, v.odometer;

-- ---------------------------------------------------------------------------
-- Customer profitability
-- ---------------------------------------------------------------------------
create or replace view customer_pnl with (security_invoker = true) as
select
  c.id,
  c.tenant_id,
  c.name,
  c.code,
  count(m.id)                        as trip_count,
  coalesce(sum(m.revenue), 0)        as revenue,
  coalesce(sum(m.margin), 0)         as margin,
  case when coalesce(sum(m.revenue), 0) > 0
       then round(coalesce(sum(m.margin),0) / sum(m.revenue) * 100, 1)
       else null end                 as margin_pct,
  coalesce((select sum(i.total - i.paid_amount) from invoices i
            where i.customer_id = c.id and i.deleted_at is null
              and i.status in ('sent','part_paid','overdue')), 0) as outstanding
from customers c
left join trip_margin m on m.customer_id = c.id
where c.deleted_at is null
group by c.id, c.tenant_id, c.name, c.code;

-- ---------------------------------------------------------------------------
-- One expiry list across every kind of document
-- ---------------------------------------------------------------------------
create or replace view document_expiries with (security_invoker = true) as
select
  d.id,
  d.tenant_id,
  d.owner_kind,
  d.doc_type,
  d.number,
  d.expires_on,
  document_state(d.expires_on) as state,
  (d.expires_on - current_date) as days_left,
  coalesce(dr.full_name, v.code) as subject,
  dr.id as driver_id,
  v.id  as vehicle_id
from documents d
left join drivers  dr on dr.id = d.driver_id
left join vehicles v  on v.id  = d.vehicle_id
where d.deleted_at is null;

-- ---------------------------------------------------------------------------
-- Receivables aging
-- ---------------------------------------------------------------------------
create or replace view receivables_aging with (security_invoker = true) as
select
  i.id,
  i.tenant_id,
  i.invoice_no,
  i.customer_id,
  c.name as customer_name,
  i.issued_on,
  i.due_on,
  i.total,
  i.paid_amount,
  i.total - i.paid_amount as outstanding,
  greatest(current_date - i.due_on, 0) as days_overdue,
  case
    when i.total - i.paid_amount <= 0 then 'paid'
    when current_date <= i.due_on     then 'current'
    when current_date - i.due_on <= 30 then '1-30'
    when current_date - i.due_on <= 60 then '31-60'
    when current_date - i.due_on <= 90 then '61-90'
    else '90+'
  end as bucket
from invoices i
join customers c on c.id = i.customer_id
where i.deleted_at is null and i.status <> 'void';

-- ---------------------------------------------------------------------------
-- Dashboard rollup — one round trip instead of a dozen
-- ---------------------------------------------------------------------------
create or replace function dashboard_summary(p_from date, p_to date)
returns jsonb
language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'revenue',        (select coalesce(sum(revenue),0) from trip_margin
                        where planned_for between p_from and p_to),
    'margin',         (select coalesce(sum(margin),0) from trip_margin
                        where planned_for between p_from and p_to),
    'trip_count',     (select count(*) from trips
                        where deleted_at is null and planned_for between p_from and p_to),
    'active_trips',   (select count(*) from trips
                        where deleted_at is null
                          and state in ('assigned','accepted','at_loading','loaded','in_transit','at_unloading')),
    'vehicles_total', (select count(*) from vehicles where deleted_at is null),
    'vehicles_on_trip',(select count(*) from vehicles where deleted_at is null and status = 'on_trip'),
    'drivers_active', (select count(*) from drivers where deleted_at is null and status = 'active'),
    'outstanding',    (select coalesce(sum(total - paid_amount),0) from invoices
                        where deleted_at is null and status in ('sent','part_paid','overdue')),
    'overdue',        (select coalesce(sum(total - paid_amount),0) from invoices
                        where deleted_at is null and status in ('sent','part_paid','overdue')
                          and due_on < current_date),
    'docs_expiring',  (select count(*) from document_expiries where state = 'expiring'),
    'docs_expired',   (select count(*) from document_expiries where state = 'expired'),
    'pending_expenses',(select count(*) from expenses
                        where deleted_at is null and status = 'submitted'),
    'fuel_anomalies', (select count(*) from fuel_logs
                        where deleted_at is null and is_anomaly
                          and filled_at::date between p_from and p_to),
    'detention_billed',(select coalesce(sum(detention_charge),0) from trips
                        where deleted_at is null and planned_for between p_from and p_to),
    'unreceipted',    (select coalesce(sum(base_amount),0) from expenses e
                        where e.deleted_at is null and e.spent_on between p_from and p_to
                          and coalesce(e.receipt_path,'') = ''
                          and e.amount > (select receipt_threshold from tenants
                                           where id = (select auth_tenant_id())))
  );
$$;
