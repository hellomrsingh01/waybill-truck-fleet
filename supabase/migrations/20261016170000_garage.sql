-- Workshops the fleet actually uses, and the extra fields the service
-- schedule form needs. Distance intervals stay on every_km so the
-- maintenance page's "remaining kilometres" keeps working.

create table service_centers (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references tenants(id) on delete cascade,
  name            text not null,
  specialization  text not null default 'general',
  location        text,
  city            text,
  address         text,
  contact_name    text,
  phone           text,
  email           text,
  bay_count       int not null default 1,
  is_active       boolean not null default true,
  deleted_at      timestamptz,
  void_reason     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (tenant_id, id),
  constraint service_centers_specialization_chk
    check (specialization in ('general', 'heavy_equipment', 'engine', 'electrical', 'bodywork', 'tyres'))
);

alter table service_centers enable row level security;
alter table service_centers force row level security;

create policy service_centers_tenant on service_centers
  for all to authenticated
  using (tenant_id = (select auth_tenant_id()))
  with check (tenant_id = (select auth_tenant_id()));

grant select, insert, update on service_centers to authenticated;
select attach_standard_triggers('service_centers');

alter table service_schedules
  add column description text,
  add column every_days int,
  add column recurrence_unit text not null default 'km',
  add column recurrence_value numeric(12,1),
  add column next_due_on date,
  add column next_due_km numeric(12,1),
  add column remind_days int,
  add column remind_km numeric(12,1),
  add column is_active boolean not null default true,
  add constraint service_schedules_unit_chk
    check (recurrence_unit in ('km', 'days', 'months'));

-- Existing rows were written as kilometres (and sometimes months as well).
-- Keep every_km as the source the maintenance page already reads.
update service_schedules
   set recurrence_unit = case
         when every_km is null and every_months is not null then 'months'
         else 'km'
       end,
       recurrence_value = coalesce(every_km, every_months);

create or replace function sync_schedule_interval() returns trigger
language plpgsql as $$
begin
  if new.recurrence_value is not null then
    if new.recurrence_unit = 'km' then
      new.every_km := new.recurrence_value;
      new.every_months := null;
      new.every_days := null;
    elsif new.recurrence_unit = 'months' then
      new.every_months := new.recurrence_value::int;
      new.every_km := null;
      new.every_days := null;
    else
      new.every_days := new.recurrence_value::int;
      new.every_km := null;
      new.every_months := null;
    end if;
  elsif new.every_km is not null then
    new.recurrence_unit := 'km';
    new.recurrence_value := new.every_km;
  elsif new.every_months is not null then
    new.recurrence_unit := 'months';
    new.recurrence_value := new.every_months;
  elsif new.every_days is not null then
    new.recurrence_unit := 'days';
    new.recurrence_value := new.every_days;
  end if;
  return new;
end $$;

create trigger service_schedules_interval
  before insert or update on service_schedules
  for each row execute function sync_schedule_interval();
