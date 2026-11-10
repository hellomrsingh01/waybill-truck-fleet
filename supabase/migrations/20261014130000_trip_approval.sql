-- Trip approval.
--
-- A driver may create a trip, but it is not a job until an owner, partner or
-- operations person sets the rate. A later edit from the driver is stored as a
-- proposal and does not touch the live row. Lifecycle moves (accept, load,
-- deliver) stay immediate. Accountant and mechanic cannot write trips at all.
--
-- auth.uid() is null for the seed and for other database sessions, and those
-- must keep working.

alter table trips
  add column awaiting_approval boolean not null default false;

create table trip_change_requests (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references tenants(id) on delete cascade,
  trip_id      uuid not null,
  proposed     jsonb not null,
  status       text not null default 'pending'
                 check (status in ('pending', 'approved', 'rejected')),
  submitted_by uuid not null,
  decided_by   uuid,
  decided_at   timestamptz,
  created_at   timestamptz not null default now(),
  unique (tenant_id, id),
  constraint trip_changes_trip_fk
    foreign key (tenant_id, trip_id) references trips (tenant_id, id) on delete cascade,
  constraint trip_changes_submitter_fk
    foreign key (tenant_id, submitted_by) references profiles (tenant_id, id)
);

create unique index trip_changes_one_pending
  on trip_change_requests (tenant_id, trip_id)
  where status = 'pending';

alter table trip_change_requests enable row level security;
alter table trip_change_requests force row level security;

create policy trip_changes_select on trip_change_requests
  for select to authenticated
  using (
    tenant_id = (select auth_tenant_id())
    and (
      (select auth_role()) in ('owner', 'partner', 'operations')
      or submitted_by = (select auth.uid())
    )
  );

create policy trip_changes_insert on trip_change_requests
  for insert to authenticated
  with check (
    tenant_id = (select auth_tenant_id())
    and (select auth_role()) = 'driver'
    and submitted_by = (select auth.uid())
    and status = 'pending'
    and exists (
      select 1 from trips t
      where t.tenant_id = trip_change_requests.tenant_id
        and t.id = trip_change_requests.trip_id
        and t.driver_id = (select auth_driver_id())
        and not t.awaiting_approval
        and t.deleted_at is null
    )
  );

create policy trip_changes_update on trip_change_requests
  for update to authenticated
  using (
    tenant_id = (select auth_tenant_id())
    and (select auth_role()) in ('owner', 'partner', 'operations')
  )
  with check (
    tenant_id = (select auth_tenant_id())
    and (select auth_role()) in ('owner', 'partner', 'operations')
  );

-- A driver may replace their own pending proposal. They cannot approve it:
-- the check keeps status = 'pending'.
create policy trip_changes_driver_update on trip_change_requests
  for update to authenticated
  using (
    tenant_id = (select auth_tenant_id())
    and submitted_by = (select auth.uid())
    and status = 'pending'
  )
  with check (
    tenant_id = (select auth_tenant_id())
    and submitted_by = (select auth.uid())
    and status = 'pending'
  );

grant select, insert, update on trip_change_requests to authenticated;

-- In-app notice for the assigned driver. Email is sent beside this when the
-- address is known; the row is what the driver sees on the next visit.
create table notifications (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references tenants(id) on delete cascade,
  profile_id uuid not null,
  trip_id    uuid,
  title      text not null,
  body       text not null,
  read_at    timestamptz,
  created_at timestamptz not null default now(),
  unique (tenant_id, id),
  constraint notifications_profile_fk
    foreign key (tenant_id, profile_id) references profiles (tenant_id, id) on delete cascade,
  constraint notifications_trip_fk
    foreign key (tenant_id, trip_id) references trips (tenant_id, id) on delete cascade
);

create index notifications_unread
  on notifications (tenant_id, profile_id, created_at desc)
  where read_at is null;

alter table notifications enable row level security;
alter table notifications force row level security;

create policy notifications_select on notifications
  for select to authenticated
  using (
    tenant_id = (select auth_tenant_id())
    and profile_id = (select auth.uid())
  );

create policy notifications_insert on notifications
  for insert to authenticated
  with check (
    tenant_id = (select auth_tenant_id())
    and (select auth_role()) in ('owner', 'partner', 'operations')
    and exists (
      select 1 from profiles p
      where p.id = notifications.profile_id
        and p.tenant_id = (select auth_tenant_id())
    )
  );

create policy notifications_update on notifications
  for update to authenticated
  using (
    tenant_id = (select auth_tenant_id())
    and profile_id = (select auth.uid())
  )
  with check (
    tenant_id = (select auth_tenant_id())
    and profile_id = (select auth.uid())
  );

grant select, insert, update on notifications to authenticated;

create or replace function guard_trip_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_role text := auth_role()::text;
begin
  if auth.uid() is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if v_role is null or v_role in ('accountant', 'mechanic') then
      raise exception 'You cannot create a trip';
    end if;
    if v_role = 'driver' then
      if auth_driver_id() is null then
        raise exception 'No driver record is linked to this sign-in';
      end if;
      new.driver_id := auth_driver_id();
      new.agreed_rate := 0;
      new.card_rate := null;
      new.other_charges := 0;
      new.carrier_cost := 0;
      new.subcontracted := false;
      new.awaiting_approval := true;
    elsif v_role not in ('owner', 'partner', 'operations') then
      raise exception 'You cannot create a trip';
    end if;
    return new;
  end if;

  if old.awaiting_approval and new.state is distinct from old.state then
    raise exception 'This trip is waiting for a rate before it can move';
  end if;

  if old.awaiting_approval and not new.awaiting_approval
     and coalesce(new.agreed_rate, 0) <= 0 then
    raise exception 'Set the agreed rate before approving this trip';
  end if;

  if v_role = 'driver' then
    if new.agreed_rate is distinct from old.agreed_rate
       or new.card_rate is distinct from old.card_rate
       or new.other_charges is distinct from old.other_charges
       or new.carrier_cost is distinct from old.carrier_cost
       or new.subcontracted is distinct from old.subcontracted
       or new.rate_card_id is distinct from old.rate_card_id
       or new.driver_id is distinct from old.driver_id
       or new.awaiting_approval is distinct from old.awaiting_approval
       or new.deleted_at is distinct from old.deleted_at
       or new.trip_no is distinct from old.trip_no
    then
      raise exception 'A driver cannot change the rate or the assignment';
    end if;

    if not old.awaiting_approval and (
         new.customer_id is distinct from old.customer_id
      or new.origin is distinct from old.origin
      or new.destination is distinct from old.destination
      or new.planned_for is distinct from old.planned_for
      or new.vehicle_id is distinct from old.vehicle_id
      or new.trailer_id is distinct from old.trailer_id
      or new.cargo_type is distinct from old.cargo_type
      or new.distance_km is distinct from old.distance_km
      or new.weight_tons is distinct from old.weight_tons
      or new.packages is distinct from old.packages
      or new.seal_no is distinct from old.seal_no
      or new.notes is distinct from old.notes
      or new.origin_site_id is distinct from old.origin_site_id
      or new.destination_site_id is distinct from old.destination_site_id
    ) then
      raise exception 'Submit this change for approval';
    end if;
  elsif v_role is null or v_role in ('accountant', 'mechanic') then
    raise exception 'You cannot change a trip';
  elsif old.awaiting_approval and not new.awaiting_approval
        and v_role not in ('owner', 'partner', 'operations') then
    raise exception 'Only the office can approve a trip';
  end if;

  return new;
end $$;

create trigger trips_guard
  before insert or update on trips
  for each row execute function guard_trip_write();

-- A trip that has no rate yet is not revenue and is not a trip this month.
create or replace function dashboard_summary(p_from date, p_to date)
returns jsonb
language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'revenue',        (select coalesce(sum(m.revenue),0) from trip_margin m
                        where m.planned_for between p_from and p_to
                          and not exists (
                            select 1 from trips t
                            where t.id = m.id and t.awaiting_approval)),
    'margin',         (select coalesce(sum(m.margin),0) from trip_margin m
                        where m.planned_for between p_from and p_to
                          and not exists (
                            select 1 from trips t
                            where t.id = m.id and t.awaiting_approval)),
    'trip_count',     (select count(*) from trips
                        where deleted_at is null and not awaiting_approval
                          and planned_for between p_from and p_to),
    'active_trips',   (select count(*) from trips
                        where deleted_at is null
                          and state in ('assigned','accepted','at_loading','loaded','in_transit','at_unloading')),
    'vehicles_total', (select count(*) from vehicles where deleted_at is null),
    'vehicles_on_trip',(select count(*) from vehicles where deleted_at is null and status = 'on_trip'),
    'drivers_active', (select count(*) from drivers where deleted_at is null and status = 'active'),
    'outstanding',    (select coalesce(sum(total - paid_amount),0) from invoices
                        where deleted_at is null and status in ('sent','part_paid','overdue')),
    'overdue',        (select coalesce(sum(total - paid_amount),0) from invoices
                        where deleted_at is null and status in ('sent','part_paid','overdue')
                          and due_on < current_date),
    'docs_expiring',  (select count(*) from document_expiries where state = 'expiring'),
    'docs_expired',   (select count(*) from document_expiries where state = 'expired'),
    'pending_expenses',(select count(*) from expenses
                        where deleted_at is null and status = 'submitted'),
    'fuel_anomalies', (select count(*) from fuel_logs
                        where deleted_at is null and is_anomaly
                          and filled_at::date between p_from and p_to),
    'detention_billed',(select coalesce(sum(detention_charge),0) from trips
                        where deleted_at is null and not awaiting_approval
                          and planned_for between p_from and p_to),
    'unreceipted',    (select coalesce(sum(base_amount),0) from expenses e
                        where e.deleted_at is null and e.spent_on between p_from and p_to
                          and coalesce(e.receipt_path,'') = ''
                          and e.amount > (select receipt_threshold from tenants
                                           where id = (select auth_tenant_id())))
  );
$$;
