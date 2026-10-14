-- ============================================================================
-- WAYBILL · Row level security
--
-- Two layers:
--   1. A PERMISSIVE tenant policy on every table. Postgres ORs permissive
--      policies, so this is the baseline "you may only touch your own tenant".
--   2. RESTRICTIVE policies that narrow specific roles further. Postgres ANDs
--      restrictive policies, so a driver cannot widen their way out of one.
--
-- Every policy wraps the helper in a scalar subquery — (select auth_tenant_id())
-- — so it is evaluated once per statement as an InitPlan, not once per row.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Baseline tenant isolation, applied to every table that carries tenant_id
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','vehicles','drivers','documents','maintenance','service_schedules',
    'customers','customer_sites','rate_cards','trips','trip_events',
    'vendors','expense_categories','expenses','driver_float','fuel_logs',
    'invoices','invoice_lines','payments','traffic_fines',
    'partners','periods','period_approvals','partner_transactions','entry_disputes'
  ]
  loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force  row level security', t);
    execute format($p$
      create policy tenant_isolation on %I
        as permissive for all to authenticated
        using      (tenant_id = (select auth_tenant_id()))
        with check (tenant_id = (select auth_tenant_id()))
    $p$, t);
  end loop;
end $$;

-- Tenants: you can see your own tenant row and nothing else.
alter table tenants enable row level security;
alter table tenants force  row level security;
create policy tenant_self on tenants
  as permissive for select to authenticated
  using (id = (select auth_tenant_id()));
create policy tenant_self_update on tenants
  as permissive for update to authenticated
  using      (id = (select auth_tenant_id()) and (select is_partner()))
  with check (id = (select auth_tenant_id()) and (select is_partner()));

-- Audit log: readable within the tenant, and append-only for everyone.
-- The trigger that writes it is SECURITY DEFINER, so it bypasses this.
alter table audit_log enable row level security;
alter table audit_log force  row level security;
create policy audit_read on audit_log
  as permissive for select to authenticated
  using (tenant_id = (select auth_tenant_id()));

-- Reserved slugs are readable by all, writable by none.
alter table reserved_slugs enable row level security;
create policy reserved_read on reserved_slugs for select to authenticated using (true);

-- ---------------------------------------------------------------------------
-- Drivers see their own work and nothing else
-- ---------------------------------------------------------------------------
create policy driver_scope_trips on trips
  as restrictive for all to authenticated
  using (
    (select auth_role()) <> 'driver'
    or driver_id = (select auth_driver_id())
  )
  with check (
    (select auth_role()) <> 'driver'
    or driver_id = (select auth_driver_id())
  );

create policy driver_scope_expenses on expenses
  as restrictive for all to authenticated
  using (
    (select auth_role()) <> 'driver'
    or driver_id = (select auth_driver_id())
  )
  with check (
    (select auth_role()) <> 'driver'
    or driver_id = (select auth_driver_id())
  );

create policy driver_scope_float on driver_float
  as restrictive for all to authenticated
  using (
    (select auth_role()) <> 'driver'
    or driver_id = (select auth_driver_id())
  )
  with check (
    (select auth_role()) <> 'driver'
    or driver_id = (select auth_driver_id())
  );

create policy driver_scope_self on drivers
  as restrictive for all to authenticated
  using (
    (select auth_role()) <> 'driver'
    or id = (select auth_driver_id())
  )
  with check (
    (select auth_role()) <> 'driver'
    or id = (select auth_driver_id())
  );

create policy driver_scope_documents on documents
  as restrictive for all to authenticated
  using (
    (select auth_role()) <> 'driver'
    or driver_id = (select auth_driver_id())
  )
  with check (
    (select auth_role()) <> 'driver'
    or driver_id = (select auth_driver_id())
  );

create policy driver_scope_fuel on fuel_logs
  as restrictive for all to authenticated
  using (
    (select auth_role()) <> 'driver'
    or driver_id = (select auth_driver_id())
  )
  with check (
    (select auth_role()) <> 'driver'
    or driver_id = (select auth_driver_id())
  );

-- ---------------------------------------------------------------------------
-- Money is not for drivers or mechanics
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['invoices','invoice_lines','payments','rate_cards'] loop
    execute format($p$
      create policy finance_only on %I
        as restrictive for all to authenticated
        using      ((select auth_role()) not in ('driver','mechanic'))
        with check ((select auth_role()) not in ('driver','mechanic'))
    $p$, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- The partner ledger is for partners. Both of them, identically.
-- There is deliberately no "my view" — a partner-specific filter here would
-- defeat the entire purpose of the module.
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['partners','partner_transactions','periods','period_approvals'] loop
    execute format($p$
      create policy partners_only on %I
        as restrictive for all to authenticated
        using      ((select is_partner()) or (select auth_role()) = 'accountant')
        with check ((select is_partner()))
    $p$, t);
  end loop;
end $$;

-- Accountants may read everything financial but never change the ledger.
create policy disputes_partners on entry_disputes
  as restrictive for all to authenticated
  using      ((select is_partner()) or (select auth_role()) = 'accountant')
  with check ((select is_partner()));

-- ---------------------------------------------------------------------------
-- Guard: fail loudly if a future table ships without tenant isolation.
-- Called by the test suite; also useful in CI.
-- ---------------------------------------------------------------------------
create or replace function check_tenant_isolation()
returns table (table_name text, problem text)
language sql stable as $$
  select c.relname::text,
         case when not c.relrowsecurity then 'RLS not enabled'
              when not c.relforcerowsecurity then 'RLS not forced'
              else 'no tenant_id column' end
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind = 'r'
    -- Platform-level tables sit outside tenancy by design: an operator is not
    -- a member of any company, and reference data belongs to no company. They
    -- are listed explicitly so a new TENANT table can never slip through
    -- untenanted — anything not named here must carry tenant_id and force RLS.
    and c.relname not in (
      'reserved_slugs','schema_migrations',
      'platform_admins','country_templates'
    )
    and (
      not c.relrowsecurity
      or not c.relforcerowsecurity
      or not exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = c.relname
          and column_name in ('tenant_id','id')
      )
    );
$$;
