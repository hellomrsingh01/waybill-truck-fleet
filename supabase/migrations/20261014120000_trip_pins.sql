-- A person's own pins on the trips list. Pending approval will use the same
-- "sit at the top" place later; until then a pin is a choice the person makes,
-- and a colleague has no business seeing it.

create table trip_pins (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  profile_id  uuid not null,
  trip_id     uuid not null,
  created_at  timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, profile_id, trip_id),
  constraint trip_pins_profile_fk
    foreign key (tenant_id, profile_id) references profiles (tenant_id, id) on delete cascade,
  constraint trip_pins_trip_fk
    foreign key (tenant_id, trip_id) references trips (tenant_id, id) on delete cascade
);

alter table trip_pins enable row level security;
alter table trip_pins force row level security;

create policy trip_pins_own_select on trip_pins
  for select to authenticated
  using (tenant_id = auth_tenant_id() and profile_id = auth.uid());

create policy trip_pins_own_insert on trip_pins
  for insert to authenticated
  with check (tenant_id = auth_tenant_id() and profile_id = auth.uid());

create policy trip_pins_own_delete on trip_pins
  for delete to authenticated
  using (tenant_id = auth_tenant_id() and profile_id = auth.uid());

grant select, insert, delete on trip_pins to authenticated;
