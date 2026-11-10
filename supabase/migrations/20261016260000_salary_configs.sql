-- One live salary configuration per employee. A voided row can be replaced.

create table salary_configs (
  id                   uuid primary key default gen_random_uuid(),
  tenant_id            uuid not null references tenants(id) on delete cascade,
  driver_id            uuid not null,
  base_salary          numeric(14,2) not null default 0,
  monthly_hours        numeric(8,2) not null default 208,
  hourly_rate          numeric(14,2) not null default 0,
  overtime_multiplier  numeric(6,2) not null default 1.25,
  standby_multiplier   numeric(6,2) not null default 0.50,
  holiday_multiplier   numeric(6,2) not null default 1.50,
  payment_mode         text not null default 'WPS',
  effective_from       date not null,
  notes                text,
  deleted_at           timestamptz,
  void_reason          text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (tenant_id, id),
  constraint salary_configs_driver_fk
    foreign key (tenant_id, driver_id) references drivers (tenant_id, id),
  constraint salary_configs_payment_chk
    check (payment_mode in ('WPS', 'Cash', 'Bank transfer'))
);

create unique index salary_configs_driver_live
  on salary_configs (tenant_id, driver_id)
  where deleted_at is null;

alter table salary_configs enable row level security;
alter table salary_configs force row level security;

create policy salary_configs_tenant on salary_configs
  for all to authenticated
  using (tenant_id = (select auth_tenant_id()))
  with check (tenant_id = (select auth_tenant_id()));

grant select, insert, update on salary_configs to authenticated;
select attach_standard_triggers('salary_configs');
