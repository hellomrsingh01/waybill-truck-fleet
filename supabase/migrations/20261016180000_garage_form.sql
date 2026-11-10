-- Specialization matches the live form: general, heavy equipment, trucks.
update service_centers
   set specialization = 'general'
 where specialization not in ('general', 'heavy_equipment', 'trucks');

alter table service_centers drop constraint service_centers_specialization_chk;
alter table service_centers add constraint service_centers_specialization_chk
  check (specialization in ('general', 'heavy_equipment', 'trucks'));

-- Recurrence is a type (distance or time), a value, and a unit of
-- kilometres or miles. Older rows stay on kilometres.
alter table service_schedules
  add column recurrence_type text not null default 'distance';

update service_schedules
   set recurrence_unit = 'km'
 where recurrence_unit not in ('km', 'miles');

alter table service_schedules drop constraint service_schedules_unit_chk;
alter table service_schedules add constraint service_schedules_unit_chk
  check (recurrence_unit in ('km', 'miles'));
alter table service_schedules add constraint service_schedules_type_chk
  check (recurrence_type in ('distance', 'time'));

create or replace function sync_schedule_interval() returns trigger
language plpgsql as $$
begin
  if new.recurrence_value is null then
    return new;
  end if;

  if new.recurrence_type = 'time' then
    new.every_days := new.recurrence_value::int;
    new.every_km := null;
    new.every_months := null;
  else
    new.every_km := case
      when new.recurrence_unit = 'miles' then round(new.recurrence_value * 1.60934, 1)
      else new.recurrence_value
    end;
    new.every_months := null;
    new.every_days := null;
  end if;
  return new;
end $$;
