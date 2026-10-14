-- ============================================================================
-- WAYBILL · Foundation
-- Tenancy, identity, audit infrastructure.
-- Every business table in this schema carries tenant_id and is protected by
-- row level security. See 20260926180000_rls.sql for the policies.
-- ============================================================================

create extension if not exists "pgcrypto";
create extension if not exists "citext";

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type user_role as enum ('owner','partner','operations','accountant','mechanic','driver');
create type tenant_plan as enum ('trial','starter','growth','fleet','enterprise');
create type tenant_status as enum ('active','suspended','cancelled');

-- ---------------------------------------------------------------------------
-- Tenants
-- ---------------------------------------------------------------------------
create table tenants (
  id              uuid primary key default gen_random_uuid(),
  slug            citext not null unique,
  name            text not null,
  legal_name      text,
  country         text not null default 'AE',
  base_currency   char(3) not null default 'AED',
  timezone        text not null default 'Asia/Dubai',
  tax_label       text not null default 'VAT',
  tax_rate        numeric(5,2) not null default 5.00,
  tax_number      text,
  trade_licence   text,
  logo_url        text,
  accent_color    text not null default '#2C5F8A',
  plan            tenant_plan not null default 'trial',
  status          tenant_status not null default 'active',
  vehicle_limit   int not null default 5,
  receipt_threshold numeric(14,2) not null default 100,
  detention_free_hours numeric(5,2) not null default 2,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint tenants_slug_format check (slug ~ '^[a-z0-9]([a-z0-9-]{1,61}[a-z0-9])?$')
);

-- Subdomains that must never be handed to a tenant.
create table reserved_slugs (slug citext primary key);
insert into reserved_slugs (slug) values
  ('www'),('app'),('api'),('admin'),('mail'),('smtp'),('imap'),('ftp'),('ns1'),('ns2'),
  ('blog'),('help'),('docs'),('status'),('cdn'),('static'),('assets'),('billing'),('support'),
  ('staging'),('dev'),('test'),('demo'),('sandbox'),('auth'),('login'),('files'),('media'),
  ('waybill'),('dashboard'),('console'),('portal'),('secure'),('internal');

create or replace function check_slug_available() returns trigger
language plpgsql as $$
begin
  if exists (select 1 from reserved_slugs where slug = new.slug) then
    raise exception 'Subdomain "%" is reserved', new.slug using errcode = '23505';
  end if;
  return new;
end $$;

create trigger tenants_slug_guard before insert or update of slug on tenants
  for each row execute function check_slug_available();

-- ---------------------------------------------------------------------------
-- Profiles — one per auth user, bound to exactly one tenant
-- ---------------------------------------------------------------------------
create table profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  tenant_id    uuid not null references tenants(id) on delete cascade,
  full_name    text not null,
  email        citext,
  phone        text,
  role         user_role not null default 'operations',
  avatar_url   text,
  language     text not null default 'en',
  is_active    boolean not null default true,
  last_seen_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (tenant_id, id)
);
create index on profiles (tenant_id, role) where is_active;
create index on profiles (tenant_id, phone);

-- ---------------------------------------------------------------------------
-- Tenant context helpers
--
-- Both are STABLE SECURITY DEFINER so RLS policies can call them without the
-- caller needing read access to profiles. Policies wrap them in a scalar
-- subquery — (select auth_tenant_id()) — so Postgres evaluates them once per
-- statement as an InitPlan rather than once per row.
-- ---------------------------------------------------------------------------
create or replace function auth_tenant_id() returns uuid
language sql stable security definer set search_path = public, auth as $$
  select tenant_id from profiles where id = auth.uid()
$$;

create or replace function auth_role() returns user_role
language sql stable security definer set search_path = public, auth as $$
  select role from profiles where id = auth.uid()
$$;

create or replace function is_finance() returns boolean
language sql stable security definer set search_path = public, auth as $$
  select coalesce((select role from profiles where id = auth.uid())
                  in ('owner','partner','accountant'), false)
$$;

create or replace function is_manager() returns boolean
language sql stable security definer set search_path = public, auth as $$
  select coalesce((select role from profiles where id = auth.uid())
                  in ('owner','partner','operations'), false)
$$;

create or replace function is_partner() returns boolean
language sql stable security definer set search_path = public, auth as $$
  select coalesce((select role from profiles where id = auth.uid())
                  in ('owner','partner'), false)
$$;

-- ---------------------------------------------------------------------------
-- updated_at
-- ---------------------------------------------------------------------------
create or replace function touch_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ---------------------------------------------------------------------------
-- Audit log — append only. Nothing in the application ever deletes from here.
-- ---------------------------------------------------------------------------
create table audit_log (
  id          bigserial primary key,
  tenant_id   uuid not null references tenants(id) on delete cascade,
  table_name  text not null,
  record_id   uuid not null,
  action      text not null check (action in ('insert','update','void','restore')),
  actor_id    uuid references auth.users(id),
  actor_name  text,
  changed     jsonb,
  old_values  jsonb,
  new_values  jsonb,
  reason      text,
  at          timestamptz not null default now()
);
create index on audit_log (tenant_id, table_name, record_id, at desc);
create index on audit_log (tenant_id, at desc);

revoke update, delete on audit_log from authenticated, anon;

create or replace function write_audit() returns trigger
language plpgsql security definer set search_path = public, auth as $$
declare
  v_actor   uuid := auth.uid();
  v_name    text;
  v_changed jsonb;
  v_action  text;
  v_old     jsonb;
  v_new     jsonb;
begin
  select full_name into v_name from profiles where id = v_actor;

  if TG_OP = 'INSERT' then
    v_action := 'insert';
    v_new := to_jsonb(new);
  else
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
    -- only the keys whose values actually changed
    select jsonb_object_agg(key, value) into v_changed
    from jsonb_each(v_new)
    where v_old -> key is distinct from value
      and key not in ('updated_at');
    if v_changed is null or v_changed = '{}'::jsonb then
      return new;
    end if;
    if (v_old ->> 'deleted_at') is null and (v_new ->> 'deleted_at') is not null then
      v_action := 'void';
    elsif (v_old ->> 'deleted_at') is not null and (v_new ->> 'deleted_at') is null then
      v_action := 'restore';
    else
      v_action := 'update';
    end if;
  end if;

  insert into audit_log (tenant_id, table_name, record_id, action,
                         actor_id, actor_name, changed, old_values, new_values, reason)
  values (new.tenant_id, TG_TABLE_NAME, new.id, v_action,
          v_actor, v_name, v_changed, v_old, v_new, new.void_reason);
  return new;
end $$;

-- Convenience: attach standard triggers to a business table.
create or replace function attach_standard_triggers(p_table text) returns void
language plpgsql as $$
begin
  execute format(
    'create trigger %1$s_touch before update on %1$s
       for each row execute function touch_updated_at()', p_table);
  execute format(
    'create trigger %1$s_audit after insert or update on %1$s
       for each row execute function write_audit()', p_table);
end $$;

create trigger tenants_touch before update on tenants
  for each row execute function touch_updated_at();
create trigger profiles_touch before update on profiles
  for each row execute function touch_updated_at();
