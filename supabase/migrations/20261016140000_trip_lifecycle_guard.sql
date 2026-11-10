-- Closing what trip_commercials left open.
--
-- advance_trip wrote whatever stage it was handed, so a driver could take a
-- trip from created to paid in one call. The stage clocks that detention is
-- computed from could be rewritten directly. An accountant could write the
-- rate. Rejecting a proposal on a billed trip failed, leaving it pinned for
-- good, and nothing stopped a trip being invoiced while a proposal waited.

-- ---------------------------------------------------------------------------
-- One legal next step. Cancelling is the only way off the chain.
-- ---------------------------------------------------------------------------
create or replace function trip_next_state(p_from trip_state) returns trip_state
language sql immutable set search_path = public as $$
  select (case p_from
    when 'created'      then 'assigned'
    when 'assigned'     then 'accepted'
    when 'accepted'     then 'at_loading'
    when 'at_loading'   then 'loaded'
    when 'loaded'       then 'in_transit'
    when 'in_transit'   then 'at_unloading'
    when 'at_unloading' then 'delivered'
    when 'delivered'    then 'pod_uploaded'
    when 'pod_uploaded' then 'verified'
    when 'verified'     then 'invoiced'
    when 'invoiced'     then 'paid'
  end)::trip_state
$$;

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
  v_role     text := auth_role()::text;
  v_name     text;
  v_free     numeric(5,2);
  v_rate     numeric(14,2);
  v_wait     numeric(8,2);
  v_hours    numeric(8,2);
begin
  select * into t from trips where id = p_trip_id for update;
  if not found then raise exception 'Trip not found'; end if;
  v_from := t.state;

  if p_to = 'cancelled' then
    if v_from in ('invoiced', 'paid', 'cancelled') then
      raise exception 'A trip that is % cannot be cancelled', replace(v_from::text, '_', ' ');
    end if;
  elsif p_to is distinct from trip_next_state(v_from) then
    raise exception 'A trip that is % moves to % next, not %',
      replace(v_from::text, '_', ' '),
      coalesce(replace(trip_next_state(v_from)::text, '_', ' '), 'nothing'),
      replace(p_to::text, '_', ' ');
  end if;

  -- The driver runs the job up to proof of delivery. Verifying, invoicing,
  -- payment and cancelling belong to the office.
  if v_actor is not null then
    if v_role = 'driver' then
      if p_to not in ('assigned', 'accepted', 'at_loading', 'loaded', 'in_transit',
                      'at_unloading', 'delivered', 'pod_uploaded') then
        raise exception 'The office takes the trip from here';
      end if;
    elsif v_role is null or v_role not in ('owner', 'partner', 'operations') then
      raise exception 'You cannot move a trip';
    end if;
  end if;

  perform set_config('waybill.trip_advance', 'on', true);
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

  perform set_config('waybill.trip_advance', '', true);
  return t;
end $$;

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
  perform set_config('waybill.trip_invoice', '', true);
end $$;

-- ---------------------------------------------------------------------------
-- The guard. The stage and its clocks change only inside advance_trip or the
-- invoicing step, for every role, because detention is billed from them.
-- ---------------------------------------------------------------------------
create or replace function guard_trip_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_role     text := auth_role()::text;
  -- An unset setting reads as null, and `not null` is null, which an IF
  -- treats as false. Coalesce, or the guard silently waves everything through.
  v_advance  boolean := coalesce(current_setting('waybill.trip_advance', true) = 'on', false);
  v_invoice  boolean := coalesce(current_setting('waybill.trip_invoice', true) = 'on', false);
  v_clocks   boolean;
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

  v_clocks := new.assigned_at     is distinct from old.assigned_at
           or new.accepted_at     is distinct from old.accepted_at
           or new.at_loading_at   is distinct from old.at_loading_at
           or new.loaded_at       is distinct from old.loaded_at
           or new.at_unloading_at is distinct from old.at_unloading_at
           or new.delivered_at    is distinct from old.delivered_at
           or new.pod_at          is distinct from old.pod_at
           or new.verified_at     is distinct from old.verified_at
           or new.detention_hours is distinct from old.detention_hours;

  if (v_clocks or new.state is distinct from old.state) and not v_advance then
    if not (v_invoice and not v_clocks
            and new.state = 'invoiced'
            and old.state in ('verified', 'pod_uploaded', 'delivered')) then
      raise exception 'A trip moves only through its next step, and that step stamps its times';
    end if;
  end if;

  if old.awaiting_approval and new.state is distinct from old.state then
    raise exception 'This trip is waiting for a rate before it can move';
  end if;

  if new.state = 'invoiced' and old.state is distinct from 'invoiced'
     and exists (select 1 from trip_change_requests r
                 where r.trip_id = new.id and r.status = 'pending') then
    raise exception '% has a change from the driver waiting. Approve or reject it before invoicing', new.trip_no;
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
    if v_invoice and not v_clocks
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

-- ---------------------------------------------------------------------------
-- The rate is the office's. Accountants read it; they do not set it.
-- ---------------------------------------------------------------------------
drop policy trip_commercials_finance on trip_commercials;

create policy trip_commercials_read on trip_commercials
  as restrictive for select to authenticated
  using ((select auth_role()) not in ('driver', 'mechanic'));

create policy trip_commercials_insert on trip_commercials
  as restrictive for insert to authenticated
  with check ((select auth_role()) in ('owner', 'partner', 'operations'));

create policy trip_commercials_update on trip_commercials
  as restrictive for update to authenticated
  using      ((select auth_role()) in ('owner', 'partner', 'operations'))
  with check ((select auth_role()) in ('owner', 'partner', 'operations'));

-- One call writes the money, and on an office create also releases the trip,
-- so a failure leaves it waiting in the approval queue rather than live at a
-- zero rate. A key that is present but null clears the value.
create or replace function save_trip_commercials(
  p_trip    uuid,
  p_money   jsonb,
  p_release boolean default false
) returns void
language plpgsql security invoker set search_path = public as $$
begin
  if auth_role()::text not in ('owner', 'partner', 'operations') then
    raise exception 'Only the office sets a trip''s rate';
  end if;

  update trip_commercials set
    agreed_rate   = case when p_money ? 'agreed_rate'
                         then coalesce((p_money->>'agreed_rate')::numeric, 0) else agreed_rate end,
    card_rate     = case when p_money ? 'card_rate'
                         then (p_money->>'card_rate')::numeric else card_rate end,
    other_charges = case when p_money ? 'other_charges'
                         then coalesce((p_money->>'other_charges')::numeric, 0) else other_charges end,
    carrier_cost  = case when p_money ? 'carrier_cost'
                         then coalesce((p_money->>'carrier_cost')::numeric, 0) else carrier_cost end,
    subcontracted = case when p_money ? 'subcontracted'
                         then coalesce((p_money->>'subcontracted')::boolean, false) else subcontracted end
  where trip_id = p_trip;
  if not found then
    raise exception 'Trip not found';
  end if;

  if p_release then
    update trips set awaiting_approval = false where id = p_trip and awaiting_approval;
  end if;
end $$;

revoke all on function save_trip_commercials(uuid, jsonb, boolean) from public;
grant execute on function save_trip_commercials(uuid, jsonb, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Rejecting always closes the request. Only applying one to a billed trip is
-- refused.
-- ---------------------------------------------------------------------------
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

  if p_approve then
    if t.state in ('invoiced', 'paid') then
      raise exception 'This trip is already billed. Reject the change instead';
    end if;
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

-- An accountant cannot read proposals, so invoicing asks here first rather
-- than raising an invoice the guard will then refuse to mark.
create or replace function pending_trip_changes(p_ids uuid[]) returns setof text
language sql stable security definer set search_path = public as $$
  select t.trip_no
  from trips t
  where t.id = any(p_ids)
    and t.tenant_id = auth_tenant_id()
    and auth_role()::text in ('owner', 'partner', 'operations', 'accountant')
    and exists (select 1 from trip_change_requests r
                where r.trip_id = t.id and r.status = 'pending')
  order by t.trip_no
$$;

revoke all on function pending_trip_changes(uuid[]) from public;
grant execute on function pending_trip_changes(uuid[]) to authenticated;
