-- Personal, employment and document details captured on the employee form.
-- Phone stays required for the app invite, but a desk-created employee may
-- not have one yet, so a blank default lets the form omit it.

alter table drivers
  add column full_name_ar text,
  add column position text,
  add column employee_type text,
  add column classification text,
  add column visa_designation text,
  add column emirates_id text,
  add column emirates_id_expires date,
  add column visa_number text,
  add column visa_status text,
  add column visa_expires date,
  add column passport_number text,
  add column passport_expires date,
  add column insurance_type text,
  add column insurance_expires date,
  add column work_permit_status text,
  add column accommodation_provided boolean not null default false;

alter table drivers alter column phone set default '';
