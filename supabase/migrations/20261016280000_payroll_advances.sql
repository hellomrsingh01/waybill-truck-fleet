-- An employee asking to be paid ahead. The number, the outstanding balance
-- and the pending status are stamped here so the form cannot invent them.

create table payroll_advances (
  id                uuid primary key default gen_random_uuid(),
  tenant_id         uuid not null references tenants(id) on delete cascade,
  advance_no        text not null,
  driver_id         uuid not null,
  requested_on      date not null,
  amount            numeric(14,2) not null default 0,
  remaining         numeric(14,2) not null default 0,
  reason            text,
  repayment_method  text not null default 'Full Salary Deduction',
  notes             text,
  status            text not null default 'pending',
  deleted_at        timestamptz,
  void_reason       text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, advance_no),
  constraint payroll_advances_driver_fk
    foreign key (tenant_id, driver_id) references drivers (tenant_id, id),
  constraint payroll_advances_method_chk
    check (repayment_method in ('Full Salary Deduction', 'Monthly Installments')),
  constraint payroll_advances_status_chk
    check (status in ('pending'))
);

create or replace function payroll_advance_fill() returns trigger
language plpgsql as $$
declare n int;
begin
  if tg_op = 'INSERT' then
    select count(*) + 1 into n from payroll_advances where tenant_id = new.tenant_id;
    new.advance_no := 'ADV-' || lpad(n::text, 4, '0');
    new.remaining := new.amount;
    new.status := 'pending';
  elsif old.remaining = old.amount then
    new.remaining := new.amount;
  end if;
  return new;
end $$;

create trigger payroll_advances_fill
  before insert or update on payroll_advances
  for each row execute function payroll_advance_fill();

alter table payroll_advances enable row level security;
alter table payroll_advances force row level security;

create policy payroll_advances_tenant on payroll_advances
  for all to authenticated
  using (tenant_id = (select auth_tenant_id()))
  with check (tenant_id = (select auth_tenant_id()));

grant select, insert, update on payroll_advances to authenticated;
select attach_standard_triggers('payroll_advances');
