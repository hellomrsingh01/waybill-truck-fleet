-- ============================================================================
-- WAYBILL · Operations
-- Customers, rate cards, and the trip lifecycle that is the spine of the system.
-- Every other number in the product — margin, detention, fuel efficiency,
-- driver pay — is derived from the timestamps recorded here.
-- ============================================================================

create type trip_state as enum (
  'created','assigned','accepted','at_loading','loaded','in_transit',
  'at_unloading','delivered','pod_uploaded','verified','invoiced','paid','cancelled'
);
create type rate_basis as enum ('per_trip','per_tonne','per_km','daily');

-- ---------------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------------
create table customers (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references tenants(id) on delete cascade,
  code          text not null,
  name          text not null,
  legal_name    text,
  tax_number    text,
  email         citext,
  phone         text,
  address       text,
  payment_terms_days int not null default 30,
  credit_limit  numeric(14,2),
  free_hours    numeric(5,2),
  detention_rate numeric(14,2) not null default 0,
  currency      char(3),
  is_active     boolean not null default true,
  notes         text,
  deleted_at    timestamptz,
  void_reason   text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, code)
);
create index on customers (tenant_id) where deleted_at is null;
select attach_standard_triggers('customers');

create table customer_sites (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  customer_id uuid not null,
  name        text not null,
  address     text,
  city        text,
  country     text,
  lat         numeric(10,6),
  lng         numeric(10,6),
  geofence_m  int not null default 300,
  contact_name  text,
  contact_phone text,
  deleted_at  timestamptz,
  void_reason text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (tenant_id, id),
  constraint customer_sites_customer_fk
    foreign key (tenant_id, customer_id) references customers (tenant_id, id) on delete cascade
);
select attach_standard_triggers('customer_sites');

-- ---------------------------------------------------------------------------
-- Rate cards — the agreed price, so under-billing is caught before invoicing
-- ---------------------------------------------------------------------------
create table rate_cards (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references tenants(id) on delete cascade,
  customer_id  uuid not null,
  origin       text not null,
  destination  text not null,
  basis        rate_basis not null default 'per_trip',
  rate         numeric(14,2) not null,
  currency     char(3) not null default 'AED',
  min_charge   numeric(14,2),
  effective_from date not null default current_date,
  effective_to   date,
  is_active    boolean not null default true,
  deleted_at   timestamptz,
  void_reason  text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (tenant_id, id),
  constraint rate_cards_customer_fk
    foreign key (tenant_id, customer_id) references customers (tenant_id, id) on delete cascade
);
create index on rate_cards (tenant_id, customer_id, is_active);
select attach_standard_triggers('rate_cards');

-- ---------------------------------------------------------------------------
-- Trips
-- ---------------------------------------------------------------------------
create table trips (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null references tenants(id) on delete cascade,
  trip_no        text not null,
  customer_id    uuid not null,
  vehicle_id     uuid,
  trailer_id     uuid,
  driver_id      uuid,
  state          trip_state not null default 'created',

  origin         text not null,
  destination    text not null,
  origin_site_id      uuid,
  destination_site_id uuid,
  distance_km    numeric(10,1),

  cargo_type     text,
  weight_tons    numeric(10,2),
  packages       int,
  seal_no        text,

  -- commercials
  rate_card_id   uuid,
  agreed_rate    numeric(14,2) not null default 0,
  card_rate      numeric(14,2),
  currency       char(3) not null default 'AED',
  fx_rate        numeric(14,6) not null default 1,
  detention_hours numeric(8,2) not null default 0,
  detention_charge numeric(14,2) not null default 0,
  other_charges  numeric(14,2) not null default 0,

  -- operational timestamps, written by state transitions
  planned_for    date,
  assigned_at    timestamptz,
  accepted_at    timestamptz,
  at_loading_at  timestamptz,
  loaded_at      timestamptz,
  at_unloading_at timestamptz,
  delivered_at   timestamptz,
  pod_at         timestamptz,
  verified_at    timestamptz,

  odo_start      numeric(12,1),
  odo_end        numeric(12,1),
  empty_km       numeric(10,1) not null default 0,

  waybill_path   text,
  pod_path       text,

  subcontracted  boolean not null default false,
  carrier_cost   numeric(14,2) not null default 0,

  notes          text,
  deleted_at     timestamptz,
  void_reason    text,
  created_by     uuid references auth.users(id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),

  unique (tenant_id, id),
  unique (tenant_id, trip_no),
  constraint trips_customer_fk   foreign key (tenant_id, customer_id) references customers (tenant_id, id),
  constraint trips_vehicle_fk    foreign key (tenant_id, vehicle_id)  references vehicles  (tenant_id, id),
  constraint trips_trailer_fk    foreign key (tenant_id, trailer_id)  references vehicles  (tenant_id, id),
  constraint trips_driver_fk     foreign key (tenant_id, driver_id)   references drivers   (tenant_id, id),
  constraint trips_rate_card_fk  foreign key (tenant_id, rate_card_id) references rate_cards (tenant_id, id),
  constraint trips_origin_site_fk      foreign key (tenant_id, origin_site_id)      references customer_sites (tenant_id, id),
  constraint trips_destination_site_fk foreign key (tenant_id, destination_site_id) references customer_sites (tenant_id, id)
);
create index on trips (tenant_id, state) where deleted_at is null;
create index on trips (tenant_id, planned_for desc);
create index on trips (tenant_id, driver_id, planned_for desc);
create index on trips (tenant_id, vehicle_id, planned_for desc);
create index on trips (tenant_id, customer_id, planned_for desc);
select attach_standard_triggers('trips');

-- ---------------------------------------------------------------------------
-- Trip events — the append-only record of who moved this trip and when
-- ---------------------------------------------------------------------------
create table trip_events (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references tenants(id) on delete cascade,
  trip_id    uuid not null,
  from_state trip_state,
  to_state   trip_state not null,
  at         timestamptz not null default now(),
  actor_id   uuid references auth.users(id),
  actor_name text,
  lat        numeric(10,6),
  lng        numeric(10,6),
  note       text,
  created_at timestamptz not null default now(),
  unique (tenant_id, id),
  constraint trip_events_trip_fk
    foreign key (tenant_id, trip_id) references trips (tenant_id, id) on delete cascade
);
create index on trip_events (tenant_id, trip_id, at);

-- ---------------------------------------------------------------------------
-- Advancing a trip: one function owns the state machine, writes the timestamp,
-- records the event, computes detention, and moves the vehicle's status.
-- ---------------------------------------------------------------------------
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
begin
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

  -- Detention becomes computable once both waiting windows have closed.
  if p_to in ('loaded','delivered') then
    select coalesce(c.free_hours, tn.detention_free_hours), coalesce(c.detention_rate, 0)
      into v_free, v_rate
    from customers c join tenants tn on tn.id = c.tenant_id
    where c.id = t.customer_id;

    v_wait := coalesce(extract(epoch from (t.loaded_at - t.at_loading_at)) / 3600.0, 0)
            + coalesce(extract(epoch from (t.delivered_at - t.at_unloading_at)) / 3600.0, 0);

    update trips set
      detention_hours  = greatest(v_wait - coalesce(v_free,0), 0),
      detention_charge = round(greatest(v_wait - coalesce(v_free,0), 0) * coalesce(v_rate,0), 2)
    where id = p_trip_id
    returning * into t;
  end if;

  -- Keep vehicle status and odometer honest without anyone retyping them.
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

-- Per-tenant trip numbering.
create or replace function next_trip_no(p_tenant uuid) returns text
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  select count(*) + 1 into n from trips where tenant_id = p_tenant;
  return 'TR-' || to_char(now(),'YYMM') || '-' || lpad(n::text, 4, '0');
end $$;
