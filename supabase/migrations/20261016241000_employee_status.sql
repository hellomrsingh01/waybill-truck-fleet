-- Employment status is Active, Inactive, On Leave, Terminated.
-- Abroad and suspended become inactive; exited becomes terminated.

alter table drivers alter column status drop default;
alter table drivers alter column status type text using status::text;

update drivers set status = case status
  when 'active' then 'active'
  when 'on_leave' then 'on_leave'
  when 'exited' then 'terminated'
  else 'inactive'
end;

drop type driver_status;
create type driver_status as enum ('active', 'inactive', 'on_leave', 'terminated');

alter table drivers
  alter column status type driver_status using status::driver_status,
  alter column status set default 'active';
