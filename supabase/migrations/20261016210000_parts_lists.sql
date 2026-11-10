-- Category and unit lists follow the stockroom form.

update parts set category = case category
  when 'brakes' then 'brake'
  when 'tyres' then 'tire'
  when 'filters' then 'filter'
  when 'hydraulics' then 'hydraulic'
  when 'general' then 'other'
  else category
end;

update parts set unit = case unit
  when 'litre' then 'liter'
  when 'metre' then 'meter'
  when 'box' then 'piece'
  else unit
end;

alter table parts drop constraint parts_category_chk;
alter table parts add constraint parts_category_chk
  check (category in (
    'engine', 'transmission', 'brake', 'electrical', 'hydraulic',
    'tire', 'filter', 'body', 'suspension', 'other'
  ));

alter table parts drop constraint parts_unit_chk;
alter table parts add constraint parts_unit_chk
  check (unit in ('piece', 'liter', 'kg', 'set', 'meter', 'pair'));
