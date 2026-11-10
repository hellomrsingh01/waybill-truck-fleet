-- A one-off payment on top of salary. Several can be live for the same
-- person. Status starts pending; the form does not set it.

create table payroll_bonuses (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references tenants(id) on delete cascade,
  driver_id    uuid not null,
  bonus_type   text not null default 'Performance',
  amount       numeric(14,2) not null default 0,
  bonus_on     date not null,
  description  text,
  status       text not null default 'pending',
  deleted_at   timestamptz,
  void_reason  text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (tenant_id, id),
  constraint payroll_bonuses_driver_fk
    foreign key (tenant_id, driver_id) references drivers (tenant_id, id),
  constraint payroll_bonuses_type_chk
    check (bonus_type in (
      'Performance', 'Annual Bonus', 'Holiday Bonus',
      'Project Completion', 'Overtime Bonus', 'Other'
    )),
  constraint payroll_bonuses_status_chk
    check (status in ('pending'))
);

alter table payroll_bonuses enable row level security;
alter table payroll_bonuses force row level security;

create policy payroll_bonuses_tenant on payroll_bonuses
  for all to authenticated
  using (tenant_id = (select auth_tenant_id()))
  with check (tenant_id = (select auth_tenant_id()));

grant select, insert, update on payroll_bonuses to authenticated;
select attach_standard_triggers('payroll_bonuses');
