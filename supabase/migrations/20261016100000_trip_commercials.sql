-- Trip money is not a column privilege problem: owner and driver both sign in
-- as `authenticated`, so a grant cannot hide a rate from one of them. The
-- money lives on its own row, and the same restrictive rule that hides rate
-- cards hides that row from a driver and a mechanic.

create table trip_commercials (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null references tenants(id) on delete cascade,
  trip_id          uuid not null,
  agreed_rate      numeric(14,2) not null default 0,
  card_rate        numeric(14,2),
  other_charges    numeric(14,2) not null default 0,
  carrier_cost     numeric(14,2) not null default 0,
  detention_charge numeric(14,2) not null default 0,
  subcontracted    boolean not null default false,
  rate_card_id     uuid,
  unique (tenant_id, id),
  unique (tenant_id, trip_id),
  constraint trip_commercials_trip_fk
    foreign key (tenant_id, trip_id) references trips (tenant_id, id) on delete cascade,
  constraint trip_commercials_rate_card_fk
    foreign key (tenant_id, rate_card_id) references rate_cards (tenant_id, id)
);

insert into trip_commercials (
  tenant_id, trip_id, agreed_rate, card_rate, other_charges, carrier_cost,
  detention_charge, subcontracted, rate_card_id
)
select
  tenant_id, id, agreed_rate, card_rate, other_charges, carrier_cost,
  detention_charge, subcontracted, rate_card_id
from trips;

alter table trip_commercials enable row level security;
alter table trip_commercials force row level security;

create policy trip_commercials_tenant on trip_commercials
  for all to authenticated
  using (tenant_id = (select auth_tenant_id()))
  with check (tenant_id = (select auth_tenant_id()));

create policy trip_commercials_finance on trip_commercials
  as restrictive for all to authenticated
  using ((select auth_role()) not in ('driver', 'mechanic'))
  with check ((select auth_role()) not in ('driver', 'mechanic'));

grant select, insert, update on trip_commercials to authenticated;

-- A driver insert cannot write this row itself: the finance rule would refuse
-- it. The zero row is created here, and the office fills the rate afterwards.
create or replace function ensure_trip_commercials() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into trip_commercials (tenant_id, trip_id)
  values (new.tenant_id, new.id)
  on conflict (tenant_id, trip_id) do nothing;
  return new;
end $$;

create trigger trips_commercials
  after insert on trips
  for each row execute function ensure_trip_commercials();

-- Reporting reads the commercial row through the invoker, so a driver join
-- comes back empty and every money figure is null.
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
  k.agreed_rate,
  k.card_rate,
  (k.card_rate is not null and k.agreed_rate < k.card_rate) as under_rate,
  t.detention_hours,
  k.detention_charge,
  k.other_charges,
  case when k.trip_id is null then null::numeric
       else k.agreed_rate + k.detention_charge + k.other_charges end as revenue,
  coalesce(direct.expense_total, 0)                           as expenses,
  coalesce(fuel.fuel_total, 0)                                as fuel_cost,
  k.carrier_cost,
  coalesce(d.per_trip_rate, 0)
    + coalesce(d.per_km_rate, 0) * coalesce(t.odo_end - t.odo_start, t.distance_km, 0)
                                                              as driver_cost,
  round(coalesce(v.monthly_depreciation + v.monthly_insurance, 0) / 30.0, 2)
                                                              as fixed_cost,
  case when k.trip_id is null then null::numeric
       else (k.agreed_rate + k.detention_charge + k.other_charges)
          - coalesce(direct.expense_total, 0)
          - coalesce(fuel.fuel_total, 0)
          - k.carrier_cost
          - (coalesce(d.per_trip_rate,0) + coalesce(d.per_km_rate,0) * coalesce(t.odo_end - t.odo_start, t.distance_km, 0))
          - round(coalesce(v.monthly_depreciation + v.monthly_insurance, 0) / 30.0, 2)
  end                                                         as margin,
  t.awaiting_approval
from trips t
left join trip_commercials k on k.trip_id = t.id
left join customers c on c.id = t.customer_id
left join vehicles  v on v.id = t.vehicle_id
left join drivers   d on d.id = t.driver_id
left join direct on direct.trip_id = t.id
left join fuel   on fuel.trip_id  = t.id
where t.deleted_at is null;

-- A trip with no rate yet has no revenue, but its fuel and expenses would
-- still drag a truck's margin. Leave those trips out of the roll-ups.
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
left join trip_margin m on m.vehicle_id = v.id and m.awaiting_approval = false
where v.deleted_at is null
group by v.id, v.tenant_id, v.code, v.plate, v.kind, v.status, v.odometer;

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
left join trip_margin m on m.customer_id = c.id and m.awaiting_approval = false
where c.deleted_at is null
group by c.id, c.tenant_id, c.name, c.code;

create or replace function dashboard_summary(p_from date, p_to date)
returns jsonb
language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'revenue',        (select coalesce(sum(m.revenue),0) from trip_margin m
                        where m.planned_for between p_from and p_to
                          and m.awaiting_approval = false),
    'margin',         (select coalesce(sum(m.margin),0) from trip_margin m
                        where m.planned_for between p_from and p_to
                          and m.awaiting_approval = false),
    'trip_count',     (select count(*) from trips
                        where deleted_at is null and not awaiting_approval
                          and planned_for between p_from and p_to),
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
    'detention_billed',(select coalesce(sum(k.detention_charge),0)
                        from trip_commercials k
                        join trips t on t.id = k.trip_id
                        where t.deleted_at is null and not t.awaiting_approval
                          and t.planned_for between p_from and p_to),
    'unreceipted',    (select coalesce(sum(base_amount),0) from expenses e
                        where e.deleted_at is null and e.spent_on between p_from and p_to
                          and coalesce(e.receipt_path,'') = ''
                          and e.amount > (select receipt_threshold from tenants
                                           where id = (select auth_tenant_id())))
  );
$$;

-- Detention money is written only from the state machine. A driver cannot
-- update the commercial row, and cannot call this except while advance_trip
-- is running.
create or replace function apply_detention_charge(p_trip uuid, p_charge numeric)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_role text := auth_role()::text;
begin
  if auth.uid() is not null then
    if v_role = 'driver' and not exists (
      select 1 from trips
      where id = p_trip and driver_id = auth_driver_id() and deleted_at is null
    ) then
      raise exception 'Not your trip';
    elsif v_role is null or v_role not in ('owner', 'partner', 'operations', 'driver') then
      raise exception 'You cannot record detention';
    end if;
    if v_role = 'driver'
       and current_setting('waybill.trip_advance', true) is distinct from 'on' then
      raise exception 'Detention is recorded when the trip moves';
    end if;
  end if;
  update trip_commercials set detention_charge = coalesce(p_charge, 0) where trip_id = p_trip;
end $$;

revoke all on function apply_detention_charge(uuid, numeric) from public;
grant execute on function apply_detention_charge(uuid, numeric) to authenticated;

create or replace function advance_trip(
  p_trip_id uuid,
  p_to      trip_state,
  p_lat     numeric default null,
  p_lng     numeric default null,
  p_note    text    default null
) returns trips
language plpgsql security invoker set search_path = public, auth as $$
declare
  t          trips;
  v_from     trip_state;
  v_actor    uuid := auth.uid();
  v_name     text;
  v_free     numeric(5,2);
  v_rate     numeric(14,2);
  v_wait     numeric(8,2);
  v_hours    numeric(8,2);
begin
  perform set_config('waybill.trip_advance', 'on', true);

  select * into t from trips where id = p_trip_id for update;
  if not found then raise exception 'Trip not found'; end if;
  v_from := t.state;
  select full_name into v_name from profiles where id = v_actor;

  update trips set
    state           = p_to,
    assigned_at     = case when p_to = 'assigned'      then now() else assigned_at end,
    accepted_at     = case when p_to = 'accepted'      then now() else accepted_at end,
    at_loading_at   = case when p_to = 'at_loading'    then now() else at_loading_at end,
    loaded_at       = case when p_to = 'loaded'        then now() else loaded_at end,
    at_unloading_at = case when p_to = 'at_unloading'  then now() else at_unloading_at end,
    delivered_at    = case when p_to = 'delivered'     then now() else delivered_at end,
    pod_at          = case when p_to = 'pod_uploaded'  then now() else pod_at end,
    verified_at     = case when p_to = 'verified'      then now() else verified_at end
  where id = p_trip_id
  returning * into t;

  insert into trip_events (tenant_id, trip_id, from_state, to_state, actor_id, actor_name, lat, lng, note)
  values (t.tenant_id, t.id, v_from, p_to, v_actor, v_name, p_lat, p_lng, p_note);

  if p_to in ('loaded','delivered') then
    select coalesce(c.free_hours, tn.detention_free_hours), coalesce(c.detention_rate, 0)
      into v_free, v_rate
    from customers c join tenants tn on tn.id = c.tenant_id
    where c.id = t.customer_id;

    v_wait := coalesce(extract(epoch from (t.loaded_at - t.at_loading_at)) / 3600.0, 0)
            + coalesce(extract(epoch from (t.delivered_at - t.at_unloading_at)) / 3600.0, 0);
    v_hours := greatest(v_wait - coalesce(v_free, 0), 0);

    update trips set detention_hours = v_hours where id = p_trip_id returning * into t;
    perform apply_detention_charge(p_trip_id, round(v_hours * coalesce(v_rate, 0), 2));
  end if;

  if t.vehicle_id is not null then
    if p_to in ('accepted','at_loading','loaded','in_transit','at_unloading') then
      update vehicles set status = 'on_trip' where id = t.vehicle_id and status <> 'workshop';
    elsif p_to in ('delivered','pod_uploaded','verified','invoiced','paid','cancelled') then
      update vehicles set status = 'available' where id = t.vehicle_id and status = 'on_trip';
    end if;
    if t.odo_end is not null then
      update vehicles set odometer = greatest(odometer, t.odo_end) where id = t.vehicle_id;
    end if;
  end if;

  return t;
end $$;

-- An accountant may mark a delivered trip invoiced, and nothing else. The
-- flag is set in the same statement batch, so a direct update still fails.
create or replace function mark_trips_invoiced(p_ids uuid[])
returns void
language plpgsql security invoker set search_path = public as $$
begin
  if auth_role()::text not in ('owner', 'partner', 'operations', 'accountant') then
    raise exception 'You cannot invoice a trip';
  end if;
  perform set_config('waybill.trip_invoice', 'on', true);
  update trips set state = 'invoiced'
  where id = any(p_ids)
    and deleted_at is null
    and not awaiting_approval
    and state in ('verified', 'pod_uploaded', 'delivered');
end $$;

revoke all on function mark_trips_invoiced(uuid[]) from public;
grant execute on function mark_trips_invoiced(uuid[]) to authenticated;

create or replace function guard_trip_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_role text := auth_role()::text;
begin
  if auth.uid() is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if v_role is null or v_role in ('accountant', 'mechanic') then
      raise exception 'You cannot create a trip';
    end if;
    if v_role = 'driver' then
      if auth_driver_id() is null then
        raise exception 'No driver record is linked to this sign-in';
      end if;
      new.driver_id := auth_driver_id();
      new.awaiting_approval := true;
    elsif v_role not in ('owner', 'partner', 'operations') then
      raise exception 'You cannot create a trip';
    end if;
    return new;
  end if;

  if old.awaiting_approval and new.state is distinct from old.state then
    raise exception 'This trip is waiting for a rate before it can move';
  end if;

  if old.awaiting_approval and not new.awaiting_approval then
    if v_role not in ('owner', 'partner', 'operations') then
      raise exception 'Only the office can approve a trip';
    end if;
    if coalesce((select agreed_rate from trip_commercials where trip_id = new.id), 0) <= 0 then
      raise exception 'Set the agreed rate before approving this trip';
    end if;
  end if;

  if v_role = 'driver' then
    if new.driver_id is distinct from old.driver_id
       or new.awaiting_approval is distinct from old.awaiting_approval
       or new.deleted_at is distinct from old.deleted_at
       or new.trip_no is distinct from old.trip_no
    then
      raise exception 'A driver cannot change the rate or the assignment';
    end if;

    if new.state is distinct from old.state
       or new.detention_hours is distinct from old.detention_hours
    then
      if current_setting('waybill.trip_advance', true) is distinct from 'on' then
        raise exception 'A trip moves forward only through its next step';
      end if;
    end if;

    if not old.awaiting_approval and (
         new.customer_id is distinct from old.customer_id
      or new.origin is distinct from old.origin
      or new.destination is distinct from old.destination
      or new.planned_for is distinct from old.planned_for
      or new.vehicle_id is distinct from old.vehicle_id
      or new.trailer_id is distinct from old.trailer_id
      or new.cargo_type is distinct from old.cargo_type
      or new.distance_km is distinct from old.distance_km
      or new.weight_tons is distinct from old.weight_tons
      or new.packages is distinct from old.packages
      or new.seal_no is distinct from old.seal_no
      or new.notes is distinct from old.notes
      or new.origin_site_id is distinct from old.origin_site_id
      or new.destination_site_id is distinct from old.destination_site_id
    ) then
      raise exception 'Submit this change for approval';
    end if;
  elsif v_role = 'accountant' then
    if current_setting('waybill.trip_invoice', true) = 'on'
       and new.state = 'invoiced'
       and old.state in ('verified', 'pod_uploaded', 'delivered')
       and new.awaiting_approval = old.awaiting_approval
    then
      return new;
    end if;
    raise exception 'You cannot change a trip';
  elsif v_role is null or v_role = 'mechanic' then
    raise exception 'You cannot change a trip';
  end if;

  return new;
end $$;

create or replace function approve_driver_trip(p_trip uuid, p_rate numeric)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  if auth_role()::text not in ('owner', 'partner', 'operations') then
    raise exception 'Only the office can approve a trip';
  end if;
  if coalesce(p_rate, 0) <= 0 then
    raise exception 'Set the agreed rate before approving this trip';
  end if;
  update trip_commercials set agreed_rate = p_rate where trip_id = p_trip;
  update trips set awaiting_approval = false
  where id = p_trip and awaiting_approval and deleted_at is null;
  if not found then
    raise exception 'This trip is not waiting for a rate';
  end if;
end $$;

revoke all on function approve_driver_trip(uuid, numeric) from public;
grant execute on function approve_driver_trip(uuid, numeric) to authenticated;

-- The proposal remembers the live values it was written against. Approving
-- it later refuses if the office has since changed one of those fields, or
-- if the trip is already on an invoice.
alter table trip_change_requests
  add column base jsonb not null default '{}'::jsonb;

create or replace function submit_trip_change(p_trip uuid, p_proposed jsonb)
returns void
language plpgsql security invoker set search_path = public as $$
declare
  t       trips;
  v_base  jsonb := '{}'::jsonb;
  v_key   text;
  v_id    uuid;
begin
  if auth_role() <> 'driver' then
    raise exception 'Only the assigned driver submits a change';
  end if;
  if p_proposed is null or p_proposed = '{}'::jsonb then
    raise exception 'Nothing to submit';
  end if;

  select * into t from trips where id = p_trip for update;
  if not found or t.deleted_at is not null then
    raise exception 'Trip not found';
  end if;
  if t.driver_id is distinct from auth_driver_id() then
    raise exception 'Not your trip';
  end if;
  if t.awaiting_approval then
    raise exception 'This trip is still waiting for its rate';
  end if;
  if t.state in ('invoiced', 'paid') then
    raise exception 'This trip is already billed';
  end if;

  for v_key in select jsonb_object_keys(p_proposed) loop
    v_base := v_base || jsonb_build_object(v_key, to_jsonb(t) -> v_key);
  end loop;

  select id into v_id
  from trip_change_requests
  where trip_id = p_trip and status = 'pending'
  for update;

  if v_id is null then
    insert into trip_change_requests (tenant_id, trip_id, proposed, base, submitted_by, status)
    values (t.tenant_id, p_trip, p_proposed, v_base, auth.uid(), 'pending');
  else
    update trip_change_requests
       set proposed = p_proposed, base = v_base
     where id = v_id;
  end if;
end $$;

revoke all on function submit_trip_change(uuid, jsonb) from public;
grant execute on function submit_trip_change(uuid, jsonb) to authenticated;

create or replace function decide_trip_change(p_id uuid, p_approve boolean)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  r      trip_change_requests;
  t      trips;
  v_key  text;
begin
  if auth_role()::text not in ('owner', 'partner', 'operations') then
    raise exception 'Only the office can decide a trip change';
  end if;

  select * into r from trip_change_requests where id = p_id for update;
  if not found or r.status <> 'pending' then
    raise exception 'That change is no longer waiting';
  end if;

  select * into t from trips where id = r.trip_id for update;
  if not found or t.deleted_at is not null then
    raise exception 'Trip not found';
  end if;
  if t.state in ('invoiced', 'paid') then
    raise exception 'This trip is already billed';
  end if;

  if p_approve then
    if r.base <> '{}'::jsonb then
      for v_key in select jsonb_object_keys(r.proposed) loop
        if r.base ? v_key and (to_jsonb(t) -> v_key) is distinct from (r.base -> v_key) then
          raise exception 'The trip changed after this was submitted. Ask the driver to send it again';
        end if;
      end loop;
    end if;

    update trips set
      planned_for    = case when r.proposed ? 'planned_for' then nullif(r.proposed->>'planned_for','')::date else planned_for end,
      customer_id    = case when r.proposed ? 'customer_id' then nullif(r.proposed->>'customer_id','')::uuid else customer_id end,
      cargo_type     = case when r.proposed ? 'cargo_type' then nullif(r.proposed->>'cargo_type','') else cargo_type end,
      origin         = case when r.proposed ? 'origin' then coalesce(nullif(r.proposed->>'origin',''), origin) else origin end,
      destination    = case when r.proposed ? 'destination' then coalesce(nullif(r.proposed->>'destination',''), destination) else destination end,
      distance_km    = case when r.proposed ? 'distance_km' then nullif(r.proposed->>'distance_km','')::numeric else distance_km end,
      weight_tons    = case when r.proposed ? 'weight_tons' then nullif(r.proposed->>'weight_tons','')::numeric else weight_tons end,
      vehicle_id     = case when r.proposed ? 'vehicle_id' then nullif(r.proposed->>'vehicle_id','')::uuid else vehicle_id end,
      trailer_id     = case when r.proposed ? 'trailer_id' then nullif(r.proposed->>'trailer_id','')::uuid else trailer_id end,
      seal_no        = case when r.proposed ? 'seal_no' then nullif(r.proposed->>'seal_no','') else seal_no end,
      notes          = case when r.proposed ? 'notes' then nullif(r.proposed->>'notes','') else notes end
    where id = t.id;
  end if;

  update trip_change_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         decided_by = auth.uid(),
         decided_at = now()
   where id = r.id;

  return r.trip_id;
end $$;

revoke all on function decide_trip_change(uuid, boolean) from public;
grant execute on function decide_trip_change(uuid, boolean) to authenticated;

drop policy trip_changes_driver_update on trip_change_requests;

create policy trip_changes_driver_update on trip_change_requests
  for update to authenticated
  using (
    tenant_id = (select auth_tenant_id())
    and submitted_by = (select auth.uid())
    and status = 'pending'
    and exists (
      select 1 from trips t
      where t.id = trip_id and t.tenant_id = trip_change_requests.tenant_id
        and t.driver_id = (select auth_driver_id())
        and t.deleted_at is null
    )
  )
  with check (
    tenant_id = (select auth_tenant_id())
    and submitted_by = (select auth.uid())
    and status = 'pending'
    and exists (
      select 1 from trips t
      where t.id = trip_id and t.tenant_id = trip_change_requests.tenant_id
        and t.driver_id = (select auth_driver_id())
        and t.deleted_at is null
        and not t.awaiting_approval
    )
  );

create or replace function guard_trip_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or auth_role() <> 'driver' then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.trip_id is distinct from old.trip_id then
    raise exception 'A change stays on the trip it was raised for';
  end if;
  if not exists (
    select 1 from trips t
    where t.id = new.trip_id and t.driver_id = auth_driver_id() and t.deleted_at is null
  ) then
    raise exception 'Not your trip';
  end if;
  return new;
end $$;

create trigger trip_changes_guard
  before insert or update on trip_change_requests
  for each row execute function guard_trip_change();

alter table trips
  drop column agreed_rate,
  drop column card_rate,
  drop column other_charges,
  drop column carrier_cost,
  drop column detention_charge,
  drop column subcontracted,
  drop column rate_card_id;
