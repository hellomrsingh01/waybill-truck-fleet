-- ============================================================================
-- WAYBILL · Per-person navigation
--
-- A dispatcher lives on Trips, an accountant on the journal, a partner on the
-- ledger. They should not have to scroll past each other's work every morning,
-- so the sidebar's order, its groups and its favourites belong to the person,
-- not the product.
--
-- One row per person. The layout is jsonb rather than a join table because it
-- is read whole, written whole, and never queried across — a table of
-- (profile, href, position) would buy nothing and cost a join on every page.
-- ============================================================================

create table nav_preferences (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  profile_id  uuid not null,
  layout      jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, profile_id),
  constraint nav_preferences_profile_fk
    foreign key (tenant_id, profile_id) references profiles (tenant_id, id)
    on delete cascade,
  -- The shape the app writes. Rejecting anything else here means a malformed
  -- layout can never be stored and then crash the sidebar on the next sign-in.
  constraint nav_preferences_shape check (
    jsonb_typeof(layout) = 'object'
    and (not (layout ? 'groups')     or jsonb_typeof(layout -> 'groups')     = 'array')
    and (not (layout ? 'favourites') or jsonb_typeof(layout -> 'favourites') = 'array')
  )
);

comment on table nav_preferences is
  'Sidebar order, group state and favourites, one row per person.';

alter table nav_preferences enable row level security;
alter table nav_preferences force  row level security;

-- Deliberately narrower than the usual tenant policy: this is one person's
-- preference, and a colleague in the same tenant has no business reading it,
-- let alone rearranging someone else's sidebar.
create policy nav_prefs_own_select on nav_preferences
  for select to authenticated
  using (tenant_id = auth_tenant_id() and profile_id = auth.uid());

create policy nav_prefs_own_insert on nav_preferences
  for insert to authenticated
  with check (tenant_id = auth_tenant_id() and profile_id = auth.uid());

create policy nav_prefs_own_update on nav_preferences
  for update to authenticated
  using (tenant_id = auth_tenant_id() and profile_id = auth.uid())
  with check (tenant_id = auth_tenant_id() and profile_id = auth.uid());

create policy nav_prefs_own_delete on nav_preferences
  for delete to authenticated
  using (tenant_id = auth_tenant_id() and profile_id = auth.uid());

create trigger nav_preferences_touch
  before update on nav_preferences
  for each row execute function touch_updated_at();

grant select, insert, update, delete on nav_preferences to authenticated;

-- Rearranging your own sidebar is not a business event; keeping it out of the
-- audit trail is the same judgement that keeps the seeded chart of accounts
-- out of it.
