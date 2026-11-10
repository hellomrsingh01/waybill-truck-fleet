-- A contract the fleet is working: who it is for, where, what it is worth,
-- and whether it is still being planned, live, or finished.

create table projects (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references tenants(id) on delete cascade,
  code            text not null,
  name            text not null,
  supervisor      text,
  customer_id     uuid,
  location        text,
  contract_value  numeric(14,2) not null default 0,
  billing_type    text not null default 'Fixed Price',
  starts_on       date,
  ends_on         date,
  status          text not null default 'planning',
  deleted_at      timestamptz,
  void_reason     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (tenant_id, id),
  constraint projects_customer_fk
    foreign key (tenant_id, customer_id) references customers (tenant_id, id),
  constraint projects_billing_chk
    check (billing_type in ('Fixed Price')),
  constraint projects_status_chk
    check (status in ('planning', 'active', 'completed')),
  constraint projects_dates_chk
    check (starts_on is null or ends_on is null or ends_on >= starts_on)
);

create unique index projects_code_live
  on projects (tenant_id, lower(code))
  where deleted_at is null;

alter table projects enable row level security;
alter table projects force row level security;

create policy projects_tenant on projects
  for all to authenticated
  using (tenant_id = (select auth_tenant_id()))
  with check (tenant_id = (select auth_tenant_id()));

grant select, insert, update on projects to authenticated;
select attach_standard_triggers('projects');
