-- ============================================================================
-- WAYBILL · Platform administration
--
-- A super admin sits outside every tenant: they provision companies onto the
-- platform, suspend them, and look at usage. They are deliberately NOT a role
-- in user_role — a tenant role is scoped to one tenant by definition, and
-- widening row level security to let one role escape its tenant would put a
-- hole in the thing the whole product is selling.
--
-- Instead: a separate table, a separate login surface, and server actions that
-- use the service role only after checking membership here. Tenant RLS is left
-- exactly as it is, so it cannot be weakened by an admin path.
--
-- The governance rule, kept from the design note: every super admin action is
-- written into the AFFECTED TENANT'S own audit trail, under the admin's name.
-- A platform operator who can act invisibly inside a customer's books would
-- undermine the promise the partner ledger makes.
-- ============================================================================

create table platform_admins (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null,
  email       citext not null unique,
  is_active   boolean not null default true,
  last_seen_at timestamptz,
  created_at  timestamptz not null default now()
);

-- Nobody reaches this table through the API. Membership is checked server-side
-- with the service role, never from a browser session.
alter table platform_admins enable row level security;
alter table platform_admins force  row level security;

create or replace function is_platform_admin(p_user uuid) returns boolean
language sql stable security definer set search_path = public, auth as $$
  select exists (select 1 from platform_admins where id = p_user and is_active)
$$;

-- ---------------------------------------------------------------------------
-- Country templates — so onboarding is a form, not an hour of configuration
-- ---------------------------------------------------------------------------
create table country_templates (
  code          text primary key,
  label         text not null,
  currency      char(3) not null,
  timezone      text not null,
  tax_label     text not null,
  tax_rate      numeric(5,2) not null,
  free_hours    numeric(5,2) not null default 2,
  driver_docs   text[] not null default '{}',
  vehicle_docs  text[] not null default '{}'
);

-- Read by the operator console through the service role. RLS on with no
-- policy means no tenant session can reach it at all.
alter table country_templates enable row level security;
alter table country_templates force  row level security;

insert into country_templates (code, label, currency, timezone, tax_label, tax_rate, free_hours, driver_docs, vehicle_docs) values
  ('AE','United Arab Emirates','AED','Asia/Dubai','VAT',5.00,2,
   array['Residence Visa','Emirates ID','Labour Card','Driving Licence','Passport','Medical Fitness'],
   array['Vehicle Registration','Insurance','Periodic Inspection','Route Permit']),
  ('SA','Saudi Arabia','SAR','Asia/Riyadh','VAT',15.00,3,
   array['Iqama','Work Permit','Driving Licence','Passport','Medical Fitness'],
   array['Istimara','Insurance','Periodic Inspection','Wasl Permit']),
  ('OM','Oman','OMR','Asia/Muscat','VAT',5.00,3,
   array['Residence Card','Labour Card','Driving Licence','Passport'],
   array['Vehicle Registration','Insurance','Periodic Inspection']),
  ('IN','India','INR','Asia/Kolkata','GST',18.00,4,
   array['Driving Licence','Aadhaar','PAN','Medical Certificate'],
   array['Registration Certificate','Insurance','Fitness Certificate','Permit','PUC']),
  ('PK','Pakistan','PKR','Asia/Karachi','GST',17.00,4,
   array['Driving Licence','CNIC','Medical Certificate'],
   array['Registration Book','Insurance','Fitness Certificate','Route Permit']);

-- ---------------------------------------------------------------------------
-- Default expense categories for a new tenant
-- ---------------------------------------------------------------------------
create or replace function seed_expense_categories(p_tenant uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into expense_categories (tenant_id, code, label, is_overhead, sort_order)
  select p_tenant, c.code, c.label, c.oh, c.n
  from (values
    ('fuel','Fuel',false,1),('toll','Tolls & road charges',false,2),
    ('border','Border & customs',false,3),('parking','Parking',false,4),
    ('fine','Traffic fines',false,5),('repair','Repairs',false,6),
    ('perdiem','Driver per-diem',false,7),('loading','Loading & labour',false,8),
    ('office','Office & admin',true,9),('salary','Salaries',true,10),
    ('insurance','Insurance',true,11)
  ) as c(code,label,oh,n)
  on conflict (tenant_id, code) do nothing;
end $$;

-- ---------------------------------------------------------------------------
-- Provisioning. One call creates the company and everything it needs to work.
-- ---------------------------------------------------------------------------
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

  -- the reserved-slug trigger on tenants guards the subdomain
  insert into tenants (slug, name, legal_name, country, base_currency, timezone,
                       tax_label, tax_rate, plan, vehicle_limit, detention_free_hours)
  values (lower(p_slug), p_name, p_legal_name, t.code, t.currency, t.timezone,
          t.tax_label, t.tax_rate, p_plan, p_vehicle_limit, t.free_hours)
  returning id into v_tenant;

  perform seed_expense_categories(v_tenant);
  perform seed_chart_of_accounts(v_tenant);

  -- The tenant's own audit trail opens with who put them on the platform.
  insert into audit_log (tenant_id, table_name, record_id, action,
                         actor_id, actor_name, reason, new_values)
  values (v_tenant, 'tenants', v_tenant, 'insert', p_actor,
          p_actor_name || ' (platform)',
          'Company provisioned on the platform',
          jsonb_build_object('slug', lower(p_slug), 'name', p_name,
                             'country', t.code, 'plan', p_plan));

  return v_tenant;
end $$;

/** Suspend or restore a tenant, leaving the reason in their own audit trail. */
create or replace function set_tenant_status(
  p_tenant uuid,
  p_status tenant_status,
  p_reason text,
  p_actor  uuid,
  p_actor_name text
) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if not is_platform_admin(p_actor) then
    raise exception 'Not a platform administrator' using errcode = '42501';
  end if;

  update tenants set status = p_status where id = p_tenant;

  insert into audit_log (tenant_id, table_name, record_id, action,
                         actor_id, actor_name, reason, new_values)
  values (p_tenant, 'tenants', p_tenant, 'update', p_actor,
          p_actor_name || ' (platform)', p_reason,
          jsonb_build_object('status', p_status));
end $$;

/** Record that a platform admin looked at a tenant's data. Support access is
 *  legitimate; doing it invisibly is not. */
create or replace function log_platform_access(
  p_tenant uuid, p_actor uuid, p_actor_name text, p_what text
) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  insert into audit_log (tenant_id, table_name, record_id, action,
                         actor_id, actor_name, reason)
  values (p_tenant, 'tenants', p_tenant, 'update', p_actor,
          p_actor_name || ' (platform)', 'Support access · ' || p_what);
end $$;

-- ---------------------------------------------------------------------------
-- What the console lists. Service-role only; never exposed to a tenant session.
-- ---------------------------------------------------------------------------
create or replace view platform_tenants as
select
  t.id, t.slug, t.name, t.legal_name, t.country, t.base_currency,
  t.plan, t.status, t.vehicle_limit, t.created_at,
  (select count(*) from profiles  p where p.tenant_id = t.id)                        as users,
  (select count(*) from vehicles  v where v.tenant_id = t.id and v.deleted_at is null) as vehicles,
  (select count(*) from drivers   d where d.tenant_id = t.id and d.deleted_at is null) as drivers,
  (select count(*) from trips     tr where tr.tenant_id = t.id and tr.deleted_at is null) as trips,
  (select coalesce(sum(i.total),0) from invoices i where i.tenant_id = t.id and i.deleted_at is null) as invoiced,
  (select max(a.at) from audit_log a where a.tenant_id = t.id)                       as last_activity
from tenants t;
