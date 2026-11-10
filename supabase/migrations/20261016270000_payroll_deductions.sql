-- Recurring or one-off amounts taken off an employee's pay. Several can
-- be live for the same person; voiding hides one without removing it.

create table payroll_deductions (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references tenants(id) on delete cascade,
  driver_id       uuid not null,
  deduction_type  text not null default 'Housing',
  description     text,
  amount          numeric(14,2) not null default 0,
  is_percentage   boolean not null default false,
  frequency       text not null default 'One Time',
  effective_from  date not null,
  effective_to    date,
  is_active       boolean not null default true,
  deleted_at      timestamptz,
  void_reason     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (tenant_id, id),
  constraint payroll_deductions_driver_fk
    foreign key (tenant_id, driver_id) references drivers (tenant_id, id),
  constraint payroll_deductions_type_chk
    check (deduction_type in (
      'Housing', 'Transport', 'Food Allowance', 'Insurance', 'Fine',
      'Loan Repayment', 'Damage', 'Absence Deduction', 'Late Deduction', 'Other'
    )),
  constraint payroll_deductions_frequency_chk
    check (frequency in ('One Time', 'Monthly')),
  constraint payroll_deductions_dates_chk
    check (effective_to is null or effective_to >= effective_from)
);

alter table payroll_deductions enable row level security;
alter table payroll_deductions force row level security;

create policy payroll_deductions_tenant on payroll_deductions
  for all to authenticated
  using (tenant_id = (select auth_tenant_id()))
  with check (tenant_id = (select auth_tenant_id()));

grant select, insert, update on payroll_deductions to authenticated;
select attach_standard_triggers('payroll_deductions');
