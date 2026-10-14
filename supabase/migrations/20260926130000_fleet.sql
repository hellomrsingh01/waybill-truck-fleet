-- ============================================================================
-- WAYBILL · Fleet
-- Vehicles, drivers, documents, maintenance.
-- Every foreign key below is composite — (tenant_id, x) references (tenant_id, id)
-- so a row in one tenant can never point at a row in another. RLS is a policy;
-- this is a structural guarantee.
-- ============================================================================

create type vehicle_kind   as enum ('truck','trailer','pickup','van','equipment');
create type vehicle_status as enum ('available','on_trip','workshop','idle','out_of_service','sold');
create type ownership_kind as enum ('owned','leased','financed');
create type doc_owner      as enum ('driver','vehicle','tenant','customer','vendor');
create type doc_status     as enum ('valid','expiring','expired','missing');
create type driver_status  as enum ('active','on_leave','abroad','suspended','exited');

-- ---------------------------------------------------------------------------
-- Vehicles
-- ---------------------------------------------------------------------------
create table vehicles (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references tenants(id) on delete cascade,
  code          text not null,
  plate         text not null,
  kind          vehicle_kind not null default 'truck',
  make          text,
  model         text,
  year          int,
  vin           text,
  axle_config   text,
  capacity_tons numeric(8,2),
  ownership     ownership_kind not null default 'owned',
  purchase_cost numeric(14,2),
  purchase_date date,
  monthly_depreciation numeric(14,2) not null default 0,
  monthly_insurance    numeric(14,2) not null default 0,
  odometer      numeric(12,1) not null default 0,
  tank_litres   numeric(8,1),
  baseline_l_per_100km numeric(6,2),
  status        vehicle_status not null default 'available',
  notes         text,
  deleted_at    timestamptz,
  void_reason   text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, code),
  unique (tenant_id, plate)
);
create index on vehicles (tenant_id, status) where deleted_at is null;
select attach_standard_triggers('vehicles');

-- ---------------------------------------------------------------------------
-- Drivers
-- ---------------------------------------------------------------------------
create table drivers (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null references tenants(id) on delete cascade,
  profile_id     uuid references profiles(id) on delete set null,
  code           text not null,
  full_name      text not null,
  phone          text not null,
  alt_phone      text,
  nationality    text,
  date_of_birth  date,
  photo_url      text,
  licence_no     text,
  licence_classes text,
  join_date      date,
  sponsor_entity text,
  status         driver_status not null default 'active',
  language       text not null default 'en',
  -- pay structure
  base_salary    numeric(14,2) not null default 0,
  per_trip_rate  numeric(14,2) not null default 0,
  per_km_rate    numeric(10,3) not null default 0,
  overtime_rate  numeric(10,2) not null default 0,
  per_diem       numeric(10,2) not null default 0,
  -- running cash float held by this driver
  float_balance  numeric(14,2) not null default 0,
  default_vehicle_id uuid,
  emergency_name  text,
  emergency_phone text,
  deleted_at     timestamptz,
  void_reason    text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, code),
  constraint drivers_default_vehicle_fk
    foreign key (tenant_id, default_vehicle_id) references vehicles (tenant_id, id)
);
create index on drivers (tenant_id, status) where deleted_at is null;
create index on drivers (tenant_id, phone);
create index on drivers (profile_id);
select attach_standard_triggers('drivers');

-- Driver record for the signed-in user, if they are a driver. Defined here
-- rather than in the foundation because it depends on the drivers table.
create or replace function auth_driver_id() returns uuid
language sql stable security definer set search_path = public, auth as $$
  select id from drivers where profile_id = auth.uid()
$$;

-- ---------------------------------------------------------------------------
-- Documents — one expiry engine for every kind of paper
-- ---------------------------------------------------------------------------
create table documents (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  owner_kind  doc_owner not null,
  driver_id   uuid,
  vehicle_id  uuid,
  doc_type    text not null,
  number      text,
  issued_on   date,
  expires_on  date,
  issuing_authority text,
  file_path   text,
  renewal_cost numeric(14,2),
  notes       text,
  deleted_at  timestamptz,
  void_reason text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (tenant_id, id),
  constraint documents_driver_fk
    foreign key (tenant_id, driver_id)  references drivers  (tenant_id, id) on delete cascade,
  constraint documents_vehicle_fk
    foreign key (tenant_id, vehicle_id) references vehicles (tenant_id, id) on delete cascade,
  constraint documents_owner_target check (
    (owner_kind = 'driver'  and driver_id is not null  and vehicle_id is null) or
    (owner_kind = 'vehicle' and vehicle_id is not null and driver_id is null)  or
    (owner_kind not in ('driver','vehicle'))
  )
);
create index on documents (tenant_id, expires_on) where deleted_at is null;
create index on documents (tenant_id, driver_id);
create index on documents (tenant_id, vehicle_id);
select attach_standard_triggers('documents');

-- Derived expiry state, so the UI and the alert engine agree on one definition.
create or replace function document_state(p_expires date) returns doc_status
language sql immutable as $$
  select case
    when p_expires is null then 'missing'::doc_status
    when p_expires < current_date then 'expired'::doc_status
    when p_expires <= current_date + 60 then 'expiring'::doc_status
    else 'valid'::doc_status
  end
$$;

-- ---------------------------------------------------------------------------
-- Maintenance
-- ---------------------------------------------------------------------------
create type maint_kind   as enum ('service','repair','inspection','tyres','breakdown','accident');
create type maint_status as enum ('planned','in_progress','completed','cancelled');

create table maintenance (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references tenants(id) on delete cascade,
  vehicle_id   uuid not null,
  kind         maint_kind not null default 'service',
  status       maint_status not null default 'planned',
  title        text not null,
  description  text,
  workshop     text,
  in_house     boolean not null default false,
  odometer     numeric(12,1),
  scheduled_for date,
  started_at   timestamptz,
  completed_at timestamptz,
  parts_cost   numeric(14,2) not null default 0,
  labour_cost  numeric(14,2) not null default 0,
  downtime_hours numeric(8,1) not null default 0,
  deleted_at   timestamptz,
  void_reason  text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (tenant_id, id),
  constraint maintenance_vehicle_fk
    foreign key (tenant_id, vehicle_id) references vehicles (tenant_id, id) on delete cascade
);
create index on maintenance (tenant_id, vehicle_id, scheduled_for desc);
create index on maintenance (tenant_id, status) where deleted_at is null;
select attach_standard_triggers('maintenance');

-- Service intervals, by distance and by time.
create table service_schedules (
  id             uuid primary key default gen_random_uuid(),
  tenant_id      uuid not null references tenants(id) on delete cascade,
  vehicle_id     uuid not null,
  label          text not null,
  every_km       numeric(10,0),
  every_months   int,
  last_done_km   numeric(12,1),
  last_done_on   date,
  deleted_at     timestamptz,
  void_reason    text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (tenant_id, id),
  constraint service_schedules_vehicle_fk
    foreign key (tenant_id, vehicle_id) references vehicles (tenant_id, id) on delete cascade
);
select attach_standard_triggers('service_schedules');
