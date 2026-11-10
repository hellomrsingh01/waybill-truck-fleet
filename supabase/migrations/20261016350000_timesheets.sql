-- A day on the attendance sheet, and the weekday a worker is usually off.
-- Marks are corrected in place; the sheet is not a document that gets voided.

create table timesheet_days (
  id                uuid primary key default gen_random_uuid(),
  tenant_id         uuid not null references tenants(id) on delete cascade,
  driver_id         uuid not null,
  worked_on         date not null,
  kind              text not null,
  hours             numeric(6,2) not null default 0,
  ot_hours          numeric(6,2) not null default 0,
  offday_ot_hours   numeric(6,2) not null default 0,
  holiday_ot_hours  numeric(6,2) not null default 0,
  incentive         numeric(14,2) not null default 0,
  deleted_at        timestamptz,
  void_reason       text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (tenant_id, id),
  constraint timesheet_days_driver_fk
    foreign key (tenant_id, driver_id) references drivers (tenant_id, id),
  constraint timesheet_days_kind_chk
    check (kind in ('full', 'off', 'absent', 'vacation')),
  constraint timesheet_days_hours_chk
    check (hours >= 0 and ot_hours >= 0 and offday_ot_hours >= 0 and holiday_ot_hours >= 0 and incentive >= 0)
);

create unique index timesheet_days_live
  on timesheet_days (tenant_id, driver_id, worked_on)
  where deleted_at is null;

create index on timesheet_days (tenant_id, worked_on);

alter table timesheet_days enable row level security;
alter table timesheet_days force row level security;

create policy timesheet_days_tenant on timesheet_days
  for all to authenticated
  using (tenant_id = (select auth_tenant_id()))
  with check (tenant_id = (select auth_tenant_id()));

grant select, insert, update on timesheet_days to authenticated;
select attach_standard_triggers('timesheet_days');

create table timesheet_offdays (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  driver_id   uuid not null,
  weekday     smallint,
  deleted_at  timestamptz,
  void_reason text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, driver_id),
  constraint timesheet_offdays_driver_fk
    foreign key (tenant_id, driver_id) references drivers (tenant_id, id),
  constraint timesheet_offdays_weekday_chk
    check (weekday is null or weekday between 0 and 6)
);

alter table timesheet_offdays enable row level security;
alter table timesheet_offdays force row level security;

create policy timesheet_offdays_tenant on timesheet_offdays
  for all to authenticated
  using (tenant_id = (select auth_tenant_id()))
  with check (tenant_id = (select auth_tenant_id()));

grant select, insert, update on timesheet_offdays to authenticated;
select attach_standard_triggers('timesheet_offdays');
