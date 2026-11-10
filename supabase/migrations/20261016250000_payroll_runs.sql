-- A payroll run is one month for one branch. Headcount, gross and net
-- stay at zero until the run is calculated; creating it only opens the period.

create table payroll_runs (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references tenants(id) on delete cascade,
  month           int not null,
  year            int not null,
  branch          text not null default 'All Branches',
  notes           text,
  status          text not null default 'pending',
  employees_count int not null default 0,
  gross           numeric(14,2) not null default 0,
  net             numeric(14,2) not null default 0,
  deleted_at      timestamptz,
  void_reason     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (tenant_id, id),
  constraint payroll_runs_month_chk check (month between 1 and 12),
  constraint payroll_runs_year_chk check (year between 2000 and 2100),
  constraint payroll_runs_status_chk check (status in ('pending', 'paid'))
);

create unique index payroll_runs_period_live
  on payroll_runs (tenant_id, year, month, lower(branch))
  where deleted_at is null;

alter table payroll_runs enable row level security;
alter table payroll_runs force row level security;

create policy payroll_runs_tenant on payroll_runs
  for all to authenticated
  using (tenant_id = (select auth_tenant_id()))
  with check (tenant_id = (select auth_tenant_id()));

grant select, insert, update on payroll_runs to authenticated;
select attach_standard_triggers('payroll_runs');
