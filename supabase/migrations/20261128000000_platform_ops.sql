-- Platform operator: change plan, change a tenant user's role, soft-cancel a
-- company (status cancelled; subdomain released so the slug can be reused).

create or replace function update_tenant_plan(
  p_tenant        uuid,
  p_plan          tenant_plan,
  p_vehicle_limit int,
  p_actor         uuid,
  p_actor_name    text,
  p_reason        text default null
) returns void
language plpgsql security definer set search_path = public, auth as $$
declare
  v_old record;
begin
  if not is_platform_admin(p_actor) then
    raise exception 'Not a platform administrator' using errcode = '42501';
  end if;
  if p_vehicle_limit is null or p_vehicle_limit < 1 then
    raise exception 'Vehicle limit must be at least 1';
  end if;

  select plan, vehicle_limit into v_old from tenants where id = p_tenant;
  if not found then
    raise exception 'Company not found';
  end if;

  update tenants
     set plan = p_plan,
         vehicle_limit = p_vehicle_limit
   where id = p_tenant;

  insert into audit_log (tenant_id, table_name, record_id, action,
                         actor_id, actor_name, reason, old_values, new_values)
  values (p_tenant, 'tenants', p_tenant, 'update', p_actor,
          p_actor_name || ' (platform)',
          coalesce(nullif(trim(p_reason), ''), 'Plan updated by platform'),
          jsonb_build_object('plan', v_old.plan, 'vehicle_limit', v_old.vehicle_limit),
          jsonb_build_object('plan', p_plan, 'vehicle_limit', p_vehicle_limit));
end $$;

create or replace function set_tenant_user_role(
  p_tenant     uuid,
  p_profile    uuid,
  p_role       user_role,
  p_actor      uuid,
  p_actor_name text
) returns void
language plpgsql security definer set search_path = public, auth as $$
declare
  v_old user_role;
  v_owners int;
begin
  if not is_platform_admin(p_actor) then
    raise exception 'Not a platform administrator' using errcode = '42501';
  end if;

  select role into v_old
    from profiles
   where id = p_profile and tenant_id = p_tenant;
  if not found then
    raise exception 'User not found in that company';
  end if;

  if v_old = p_role then
    return;
  end if;

  -- Never leave a company with zero owners.
  if v_old = 'owner' and p_role is distinct from 'owner' then
    select count(*) into v_owners
      from profiles
     where tenant_id = p_tenant
       and role = 'owner'
       and is_active
       and id is distinct from p_profile;
    if v_owners < 1 then
      raise exception 'A company must keep at least one owner';
    end if;
  end if;

  update profiles set role = p_role where id = p_profile and tenant_id = p_tenant;

  insert into audit_log (tenant_id, table_name, record_id, action,
                         actor_id, actor_name, reason, old_values, new_values)
  values (p_tenant, 'profiles', p_profile, 'update', p_actor,
          p_actor_name || ' (platform)',
          'Role changed by platform',
          jsonb_build_object('role', v_old),
          jsonb_build_object('role', p_role));
end $$;

/** Soft-cancel: status = cancelled, records stay, subdomain released for reuse. */
create or replace function cancel_tenant(
  p_tenant     uuid,
  p_actor      uuid,
  p_actor_name text,
  p_reason     text
) returns void
language plpgsql security definer set search_path = public, auth as $$
declare
  v_slug   text;
  v_status tenant_status;
  v_new    text;
begin
  if not is_platform_admin(p_actor) then
    raise exception 'Not a platform administrator' using errcode = '42501';
  end if;
  if length(trim(p_reason)) < 4 then
    raise exception 'Give a reason — it goes into the tenant''s own audit trail';
  end if;

  select slug, status into v_slug, v_status from tenants where id = p_tenant;
  if not found then
    raise exception 'Company not found';
  end if;
  if v_status = 'cancelled' then
    raise exception 'Company is already cancelled';
  end if;

  -- Free the trading subdomain so a new company can take it. The cancelled
  -- row keeps a unique slug derived from its id.
  v_new := left(regexp_replace(v_slug, '-x-[a-f0-9]+$', ''), 40)
           || '-x-' || substr(replace(p_tenant::text, '-', ''), 1, 8);

  update tenants
     set status = 'cancelled',
         slug = v_new
   where id = p_tenant;

  insert into audit_log (tenant_id, table_name, record_id, action,
                         actor_id, actor_name, reason, old_values, new_values)
  values (p_tenant, 'tenants', p_tenant, 'update', p_actor,
          p_actor_name || ' (platform)', trim(p_reason),
          jsonb_build_object('status', v_status, 'slug', v_slug),
          jsonb_build_object('status', 'cancelled', 'slug', v_new));
end $$;

grant execute on function update_tenant_plan(uuid, tenant_plan, int, uuid, text, text) to service_role;
grant execute on function set_tenant_user_role(uuid, uuid, user_role, uuid, text) to service_role;
grant execute on function cancel_tenant(uuid, uuid, text, text) to service_role;
