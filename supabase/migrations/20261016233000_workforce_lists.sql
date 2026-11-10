-- The Employees settings tab owns three catalogues: document types, training
-- categories and training types. Active rows are what the upload forms offer.
-- in_compliance decides the columns on the compliance matrix. A system row
-- cannot be voided; switching it off only hides it.

create table workforce_lists (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references tenants(id) on delete cascade,
  kind            text not null,
  name            text not null,
  column_label    text,
  in_compliance   boolean not null default false,
  is_active       boolean not null default true,
  is_system       boolean not null default false,
  sort_order      int not null default 0,
  deleted_at      timestamptz,
  void_reason     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (tenant_id, id),
  constraint workforce_lists_kind_chk
    check (kind in ('doc_type', 'training_category', 'training_type'))
);

create unique index workforce_lists_name_live
  on workforce_lists (tenant_id, kind, lower(name))
  where deleted_at is null;

alter table workforce_lists enable row level security;
alter table workforce_lists force row level security;

create policy workforce_lists_tenant on workforce_lists
  for all to authenticated
  using (tenant_id = (select auth_tenant_id()))
  with check (tenant_id = (select auth_tenant_id()));

grant select, insert, update on workforce_lists to authenticated;
select attach_standard_triggers('workforce_lists');

create or replace function guard_workforce_list()
returns trigger
language plpgsql
as $$
begin
  if old.is_system and new.deleted_at is not null and old.deleted_at is null then
    raise exception 'A system type stays on the list';
  end if;
  return new;
end;
$$;

create trigger workforce_lists_guard
  before update on workforce_lists
  for each row execute function guard_workforce_list();

create or replace function seed_workforce_lists(p_tenant uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into workforce_lists
    (tenant_id, kind, name, column_label, in_compliance, is_active, is_system, sort_order)
  select p_tenant, v.kind, v.name, v.label, v.comp, true, v.sys, v.n
  from (values
    ('doc_type', 'Passport', 'Pass', true, true, 1),
    ('doc_type', 'Visa', 'Visa', true, true, 2),
    ('doc_type', 'EID Card', 'EID', true, true, 3),
    ('doc_type', 'License', 'Lic', true, false, 4),
    ('doc_type', 'Medical', 'Med', true, false, 5),
    ('doc_type', 'Health Insurance', 'HI', true, false, 6),
    ('doc_type', 'Contract', 'Cont', true, false, 7),
    ('doc_type', 'Work Permit', 'WP', true, false, 8),
    ('doc_type', 'CICPA', 'CICPA', true, true, 9),
    ('doc_type', 'Gate Pass', 'Gate', true, false, 10),
    ('doc_type', 'FMS - IVMS', 'IVMS', true, false, 11),
    ('doc_type', 'RFID Card', 'RFID', true, false, 12),
    ('doc_type', 'Warning Letter', 'Warn', false, false, 13),
    ('doc_type', 'Accident Report', 'Acc', false, false, 14),
    ('doc_type', 'Other', 'Other', false, true, 15),
    ('training_category', 'DDC (HV) Training', 'DDC HV', true, false, 1),
    ('training_category', 'DDC (LV) Training', 'DDC LV', true, false, 2),
    ('training_category', 'DDC (HE) Training', 'DDC HE', true, false, 3),
    ('training_category', 'H2S Level-1 ATA', 'H2S-1', true, false, 4),
    ('training_category', 'H2S Level-2', 'H2S-2', true, false, 5),
    ('training_category', 'Fire Fighting', 'Fire', true, false, 6),
    ('training_category', 'First Aid', 'FA', true, false, 7),
    ('training_category', 'ADNOC Medical Examination', 'Med', true, false, 8),
    ('training_category', 'Onshore Induction + ADNOC Life Saving Rules', 'Induct', true, false, 9),
    ('training_category', '3rd Party Certification', '3rdP', true, false, 10),
    ('training_category', 'RFID Card', 'RFID', true, false, 11),
    ('training_type', 'Safety', null, false, false, 1),
    ('training_type', 'Equipment', null, false, false, 2),
    ('training_type', 'License Renewal', null, false, false, 3),
    ('training_type', 'Compliance', null, false, false, 4)
  ) as v(kind, name, label, comp, sys, n)
  where not exists (
    select 1 from workforce_lists w
    where w.tenant_id = p_tenant
      and w.kind = v.kind
      and lower(w.name) = lower(v.name)
      and w.deleted_at is null
  );
end;
$$;

select seed_workforce_lists(id) from tenants;

-- New companies get the same catalogue. The original provision_tenant predates
-- this table, so it is replaced here rather than edited in place.
create or replace function provision_tenant(
  p_slug      text,
  p_name      text,
  p_country   text,
  p_admin_name text,
  p_actor     uuid,
  p_actor_name text,
  p_legal_name text default null,
  p_plan      tenant_plan default 'trial',
  p_vehicle_limit int default 5
) returns uuid
language plpgsql security definer set search_path = public, auth as $$
declare
  v_tenant uuid;
  t country_templates;
begin
  if not is_platform_admin(p_actor) then
    raise exception 'Not a platform administrator' using errcode = '42501';
  end if;

  select * into t from country_templates where code = upper(p_country);
  if not found then
    raise exception 'No template for country %', p_country;
  end if;

  insert into tenants (slug, name, legal_name, country, base_currency, timezone,
                       tax_label, tax_rate, plan, vehicle_limit, detention_free_hours)
  values (lower(p_slug), p_name, p_legal_name, t.code, t.currency, t.timezone,
          t.tax_label, t.tax_rate, p_plan, p_vehicle_limit, t.free_hours)
  returning id into v_tenant;

  perform seed_expense_categories(v_tenant);
  perform seed_chart_of_accounts(v_tenant);
  perform seed_workforce_lists(v_tenant);

  insert into audit_log (tenant_id, table_name, record_id, action,
                         actor_id, actor_name, reason, new_values)
  values (v_tenant, 'tenants', v_tenant, 'insert', p_actor,
          p_actor_name || ' (platform)',
          'Company provisioned on the platform',
          jsonb_build_object('slug', lower(p_slug), 'name', p_name,
                             'country', t.code, 'plan', p_plan));

  return v_tenant;
end $$;
