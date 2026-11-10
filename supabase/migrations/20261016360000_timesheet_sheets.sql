-- The month sheet a single entry belongs to: which project, truck and
-- area the days were worked on. The days themselves stay on timesheet_days.

create table timesheet_sheets (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  driver_id   uuid not null,
  year        smallint not null,
  month       smallint not null,
  project_id  uuid,
  vehicle_id  uuid,
  area        text,
  deleted_at  timestamptz,
  void_reason text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (tenant_id, id),
  constraint timesheet_sheets_driver_fk
    foreign key (tenant_id, driver_id) references drivers (tenant_id, id),
  constraint timesheet_sheets_project_fk
    foreign key (tenant_id, project_id) references projects (tenant_id, id),
  constraint timesheet_sheets_vehicle_fk
    foreign key (tenant_id, vehicle_id) references vehicles (tenant_id, id),
  constraint timesheet_sheets_month_chk
    check (month between 1 and 12 and year between 2000 and 2100)
);

create unique index timesheet_sheets_live
  on timesheet_sheets (tenant_id, driver_id, year, month)
  where deleted_at is null;

alter table timesheet_sheets enable row level security;
alter table timesheet_sheets force row level security;

create policy timesheet_sheets_tenant on timesheet_sheets
  for all to authenticated
  using (tenant_id = (select auth_tenant_id()))
  with check (tenant_id = (select auth_tenant_id()));

grant select, insert, update on timesheet_sheets to authenticated;
select attach_standard_triggers('timesheet_sheets');
