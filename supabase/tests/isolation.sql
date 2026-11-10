-- ============================================================================
-- WAYBILL · Tenant isolation suite
--
-- Two tenants exist in the seed: Al Falah Transport and Gulf Line Cargo, who
-- are competitors. This asserts that neither can read or write a single row of
-- the other's data.
--
-- Each persona runs inside its own transaction, because SET LOCAL ROLE only
-- applies within one — running these as the superuser would bypass row level
-- security entirely and every assertion would pass while proving nothing.
--
--   pnpm db:test
-- ============================================================================
\set ON_ERROR_STOP on
\pset pager off
\pset tuples_only on
\pset format unaligned

\set ALFALAH '11111111-1111-1111-1111-111111111111'
\set GULF    '22222222-2222-2222-2222-222222222222'

create or replace function _ck(p_label text, p_ok boolean) returns text
language plpgsql as $$
begin
  if p_ok then return '  PASS  ' || p_label; end if;
  raise exception 'FAIL: %', p_label;
end $$;

select '';
select '  Tenant isolation ------------------------------------------------';

-- ---------------------------------------------------------------------------
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}';

  select _ck('Al Falah: trips scoped',            not exists (select 1 from trips            where tenant_id <> :'ALFALAH'));
  select _ck('Al Falah: vehicles scoped',         not exists (select 1 from vehicles         where tenant_id <> :'ALFALAH'));
  select _ck('Al Falah: drivers scoped',          not exists (select 1 from drivers          where tenant_id <> :'ALFALAH'));
  select _ck('Al Falah: customers scoped',        not exists (select 1 from customers        where tenant_id <> :'ALFALAH'));
  select _ck('Al Falah: invoices scoped',         not exists (select 1 from invoices         where tenant_id <> :'ALFALAH'));
  select _ck('Al Falah: expenses scoped',         not exists (select 1 from expenses         where tenant_id <> :'ALFALAH'));
  select _ck('Al Falah: partner ledger scoped',   not exists (select 1 from partner_transactions where tenant_id <> :'ALFALAH'));
  select _ck('Al Falah: audit trail scoped',      not exists (select 1 from audit_log        where tenant_id <> :'ALFALAH'));
  select _ck('Al Falah: sees exactly one tenant', (select count(*) from tenants) = 1);
  select _ck('Al Falah: trip_margin view scoped', not exists (select 1 from trip_margin      where tenant_id <> :'ALFALAH'));
  select _ck('Al Falah: partner_statements scoped', not exists (select 1 from partner_statements where tenant_id <> :'ALFALAH'));
  select _ck('Al Falah: vehicle_inventory scoped',  not exists (select 1 from vehicle_inventory  where tenant_id <> :'ALFALAH'));
  select _ck('Al Falah: vehicle_compliance scoped', not exists (select 1 from vehicle_compliance where tenant_id <> :'ALFALAH'));
  select _ck('Al Falah: vehicle_doc_current scoped', not exists (select 1 from vehicle_doc_current where tenant_id <> :'ALFALAH'));
  -- the compliance matrix must cover the whole fleet, not just vehicles that
  -- happen to have a document on file
  select _ck('Al Falah: compliance covers every vehicle',
    (select count(*) from vehicle_compliance) = (select count(*) from vehicles where deleted_at is null));
  select _ck('Al Falah: does see its own data',   (select count(*) from trips) > 50);

  -- the ledger is financial data and deserves its own assertions
  select _ck('Al Falah: chart of accounts scoped', not exists (select 1 from accounts          where tenant_id <> :'ALFALAH'));
  select _ck('Al Falah: journal scoped',           not exists (select 1 from journal_entries   where tenant_id <> :'ALFALAH'));
  select _ck('Al Falah: journal lines scoped',     not exists (select 1 from journal_lines     where tenant_id <> :'ALFALAH'));
  select _ck('Al Falah: supplier bills scoped',    not exists (select 1 from supplier_bills    where tenant_id <> :'ALFALAH'));
  select _ck('Al Falah: quotations scoped',        not exists (select 1 from quotation_pipeline where tenant_id <> :'ALFALAH'));
  select _ck('Al Falah: payables aging scoped',    not exists (select 1 from payables_aging    where tenant_id <> :'ALFALAH'));

  -- and the books must actually balance, as the signed-in user sees them
  select _ck('Al Falah: ledger balances',
    (select round(coalesce(sum(l.debit) - sum(l.credit), 0), 2)
       from journal_lines l join journal_entries e on e.id = l.entry_id
      where e.status = 'posted') = 0);
rollback;

select '';
select '  Cross-tenant writes ----------------------------------------------';

-- ---------------------------------------------------------------------------
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}';
  do $$
  declare refused boolean := false;
  begin
    begin
      insert into customers (tenant_id, code, name)
      values ('22222222-2222-2222-2222-222222222222', 'HACK-1', 'Injected row');
    exception when others then refused := true;
    end;
    if not refused then raise exception 'FAIL: cross-tenant INSERT was allowed'; end if;
    raise notice '  PASS  Cross-tenant INSERT refused by WITH CHECK';
  end $$;
rollback;

select '';
select '  The other side of the wall ----------------------------------------';

-- ---------------------------------------------------------------------------
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-0000000000ff","role":"authenticated"}';

  select _ck('Gulf Line: trips scoped',          not exists (select 1 from trips    where tenant_id <> :'GULF'));
  select _ck('Gulf Line: cannot see Al Falah vehicles', not exists (select 1 from vehicles where tenant_id = :'ALFALAH'));
  select _ck('Gulf Line: cannot see Al Falah money',    not exists (select 1 from invoices where tenant_id = :'ALFALAH'));
  select _ck('Gulf Line: does see its own trip',        exists (select 1 from trips where trip_no = 'GL-TR-0001'));
rollback;

select '';
select '  Role scoping inside a tenant ---------------------------------------';

-- ---------------------------------------------------------------------------
begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000005","role":"authenticated"}';

  select _ck('Driver: sees only their own trips',
    not exists (select 1 from trips
                where driver_id is distinct from (select id from drivers limit 1)));
  select _ck('Driver: sees at least their own trips', (select count(*) from trips) > 0);
  select _ck('Driver: cannot read the partner ledger', (select count(*) from partner_transactions) = 0);
  select _ck('Driver: cannot read invoices',           (select count(*) from invoices) = 0);
  select _ck('Driver: cannot read rate cards',         (select count(*) from rate_cards) = 0);
  select _ck('Driver: cannot read the chart of accounts', (select count(*) from accounts) = 0);
  select _ck('Driver: cannot read the journal',           (select count(*) from journal_entries) = 0);
  select _ck('Driver: cannot read supplier bills',        (select count(*) from supplier_bills) = 0);
rollback;

select '';
select '  Files ------------------------------------------------------------------';

-- A bucket is a second front door. The tables can be perfect and the files
-- still readable by the wrong company, so the storage policies get the same
-- treatment as everything else.
begin;
  set local role postgres;
  insert into trips (id, tenant_id, trip_no, customer_id, origin, destination, planned_for)
  values ('11111111-aaaa-4aaa-aaaa-aaaaaaaaaaaa','11111111-1111-1111-1111-111111111111',
          'TR-FILE-TEST','e0000000-0000-0000-0000-000000000001','A','B',current_date);
  insert into trip_attachments (tenant_id, trip_id, path, file_name, mime_type)
  values ('11111111-1111-1111-1111-111111111111','11111111-aaaa-4aaa-aaaa-aaaaaaaaaaaa',
          '11111111-1111-1111-1111-111111111111/11111111-aaaa-4aaa-aaaa-aaaaaaaaaaaa/note.png',
          'note.png','image/png');
  insert into storage.objects (bucket_id, name, owner)
  values ('trip-files',
          '11111111-1111-1111-1111-111111111111/11111111-aaaa-4aaa-aaaa-aaaaaaaaaaaa/note.png',
          'a0000000-0000-0000-0000-000000000001');

  -- The owner's side
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}';
  select _ck('Files: owner sees their own attachment row',
    exists (select 1 from trip_attachments where file_name = 'note.png'));
  select _ck('Files: owner sees the object in the bucket',
    exists (select 1 from storage.objects where bucket_id = 'trip-files'));

  -- The other side of the wall
  set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-0000000000ff","role":"authenticated"}';
  select _ck('Files: a competitor sees no attachment row',
    not exists (select 1 from trip_attachments));
  select _ck('Files: a competitor sees no object in the bucket',
    not exists (select 1 from storage.objects where bucket_id = 'trip-files'));

  do $$
  declare refused boolean := false;
  begin
    begin
      insert into storage.objects (bucket_id, name)
      values ('trip-files','11111111-1111-1111-1111-111111111111/sneak/evil.txt');
    exception when others then refused := true;
    end;
    if not refused then raise exception 'FAIL: wrote a file into another tenant''s folder'; end if;
    raise notice '  PASS  Files: cannot write into another tenant''s folder';
  end $$;
rollback;

select '';
select '  Private preferences ---------------------------------------------------';

-- A sidebar layout is one person's furniture. Tenant scoping is not enough
-- here: a colleague in the same company must not read it either, and must not
-- be able to rearrange someone else's menu.
begin;
  set local role postgres;
  -- Start from a known state rather than from whatever the app has already
  -- saved: this whole block rolls back, so nobody's real sidebar is touched.
  delete from nav_preferences;
  insert into nav_preferences (tenant_id, profile_id, layout) values
    ('11111111-1111-1111-1111-111111111111','a0000000-0000-0000-0000-000000000001',
     '{"favourites":["/trips"],"groups":[]}'),
    ('11111111-1111-1111-1111-111111111111','a0000000-0000-0000-0000-000000000002',
     '{"favourites":["/journal"],"groups":[]}');

  set local role authenticated;
  set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}';

  select _ck('Nav prefs: sees exactly one row — their own',
    (select count(*) from nav_preferences) = 1);
  select _ck('Nav prefs: the row is theirs',
    exists (select 1 from nav_preferences
             where profile_id = 'a0000000-0000-0000-0000-000000000001'));
  select _ck('Nav prefs: a colleague''s row is invisible',
    not exists (select 1 from nav_preferences
                 where profile_id = 'a0000000-0000-0000-0000-000000000002'));

  do $$
  declare n int;
  begin
    -- Not an error: the UPDATE simply matches no row, which is RLS working.
    update nav_preferences set layout = '{"favourites":["/audit"],"groups":[]}'
     where profile_id = 'a0000000-0000-0000-0000-000000000002';
    get diagnostics n = row_count;
    if n <> 0 then raise exception 'FAIL: rewrote a colleague''s sidebar'; end if;
    raise notice '  PASS  Nav prefs: cannot rewrite a colleague''s sidebar';
  end $$;

  do $$
  declare refused boolean := false;
  begin
    begin
      insert into nav_preferences (tenant_id, profile_id, layout)
      values ('11111111-1111-1111-1111-111111111111',
              'a0000000-0000-0000-0000-000000000003', '{}');
    exception when others then refused := true;
    end;
    if not refused then raise exception 'FAIL: created a sidebar for someone else'; end if;
    raise notice '  PASS  Nav prefs: cannot create one for someone else';
  end $$;
rollback;

select '';
select '  Platform administration ---------------------------------------------';

-- The operator account belongs to no tenant. That is the whole design: a
-- super admin is not a role inside a company, because a role inside a company
-- is scoped to that company by definition.
select _ck('Operator has no tenant membership',
  not exists (select 1 from profiles where id = 'a0000000-0000-0000-0000-00000000ad01'));

select _ck('Operator is recorded as a platform admin',
  is_platform_admin('a0000000-0000-0000-0000-00000000ad01'));

select _ck('A tenant owner is NOT a platform admin',
  not is_platform_admin('a0000000-0000-0000-0000-000000000001'));

begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}';
  -- platform_admins is invisible from a tenant session, so a tenant user
  -- cannot even probe for who the operators are
  select _ck('Tenant user cannot read platform_admins',
    (select count(*) from platform_admins) = 0);
rollback;

select '';
select '  Trip money, notices and proposals ----------------------------------';

begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000005","role":"authenticated"}';

  select _ck('Driver: cannot read trip commercials',
    (select count(*) from trip_commercials) = 0);
  select _ck('Driver: trip margin hides the agreed rate',
    not exists (select 1 from trip_margin where agreed_rate is not null));
  select _ck('Driver: trip margin hides revenue',
    not exists (select 1 from trip_margin where revenue is not null));

  do $$
  declare refused boolean := false;
  begin
    begin
      update trips set detention_hours = 99
      where id = (
        select id from trips
        where driver_id = auth_driver_id() and deleted_at is null
        limit 1
      );
    exception when others then refused := true;
    end;
    if not refused then raise exception 'FAIL: driver wrote detention hours directly'; end if;
    raise notice '  PASS  Driver: cannot write detention directly';
  end $$;

  do $$
  declare refused boolean := false;
  begin
    begin
      update trips set state = 'cancelled'
      where id = (
        select id from trips
        where driver_id = auth_driver_id() and deleted_at is null and state <> 'cancelled'
        limit 1
      );
    exception when others then refused := true;
    end;
    if not refused then raise exception 'FAIL: driver changed trip state directly'; end if;
    raise notice '  PASS  Driver: cannot change state except through the next step';
  end $$;

  do $$
  declare refused boolean := false;
  begin
    begin
      perform apply_detention_charge(
        (select id from trips where driver_id = auth_driver_id() and deleted_at is null limit 1),
        99999
      );
    exception when others then refused := true;
    end;
    if not refused then raise exception 'FAIL: driver set a detention charge'; end if;
    raise notice '  PASS  Driver: cannot set a detention charge';
  end $$;
rollback;

begin;
  set local role postgres;
  delete from notifications;
  insert into notifications (tenant_id, profile_id, title, body) values
    ('11111111-1111-1111-1111-111111111111','a0000000-0000-0000-0000-000000000005',
     'Trip TR-1', 'Load at A, deliver to B.'),
    ('11111111-1111-1111-1111-111111111111','a0000000-0000-0000-0000-000000000001',
     'Trip TR-2', 'Load at C, deliver to D.');

  set local role authenticated;
  set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000005","role":"authenticated"}';

  select _ck('Notices: a driver sees exactly their own',
    (select count(*) from notifications) = 1);
  select _ck('Notices: a colleague''s notice is invisible',
    not exists (select 1 from notifications
                 where profile_id = 'a0000000-0000-0000-0000-000000000001'));

  do $$
  declare n int;
  begin
    update notifications set read_at = now()
     where profile_id = 'a0000000-0000-0000-0000-000000000001';
    get diagnostics n = row_count;
    if n <> 0 then raise exception 'FAIL: marked a colleague''s notice read'; end if;
    raise notice '  PASS  Notices: cannot mark a colleague''s notice read';
  end $$;
rollback;

begin;
  set local role postgres;
  insert into trip_change_requests (id, tenant_id, trip_id, proposed, status, submitted_by)
  select 'c0000000-0000-4000-8000-0000000000c1', t.tenant_id, t.id,
         '{"destination":"Fujairah"}'::jsonb, 'pending', 'a0000000-0000-0000-0000-000000000005'
  from trips t
  where t.driver_id = 'd0000000-0000-0000-0000-000000000001'
    and t.deleted_at is null and not t.awaiting_approval
  limit 1;

  set local role authenticated;
  set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000005","role":"authenticated"}';

  do $$
  declare refused boolean := false;
  begin
    begin
      update trip_change_requests
         set trip_id = (
           select id from trips
           where driver_id is distinct from auth_driver_id() and deleted_at is null
           limit 1
         )
       where id = 'c0000000-0000-4000-8000-0000000000c1';
    exception when others then refused := true;
    end;
    if not refused then raise exception 'FAIL: driver pointed a change at another trip'; end if;
    raise notice '  PASS  Driver: cannot point a change at someone else''s trip';
  end $$;
rollback;

select '';
select '  Trip lifecycle ------------------------------------------------------';

-- Two of Balwinder's trips, put at the start of the chain and at proof of
-- delivery. The ids travel in transaction-local settings, because psql
-- variables do not reach inside a DO block.
begin;
  set local role postgres;
  do $$
  begin
    perform set_config('waybill_test.early', id::text, true) from trips
     where driver_id = 'd0000000-0000-0000-0000-000000000001' and deleted_at is null
     order by planned_for desc, id limit 1;
    perform set_config('waybill_test.pod', id::text, true) from trips
     where driver_id = 'd0000000-0000-0000-0000-000000000001' and deleted_at is null
     order by planned_for desc, id offset 1 limit 1;
    update trips set state = 'created', awaiting_approval = false
     where id = current_setting('waybill_test.early')::uuid;
    update trips set state = 'pod_uploaded', awaiting_approval = false
     where id = current_setting('waybill_test.pod')::uuid;
  end $$;

  set local role authenticated;
  set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000005","role":"authenticated"}';

  do $$
  declare refused boolean := false;
  begin
    begin
      perform advance_trip(current_setting('waybill_test.early')::uuid, 'paid');
    exception when others then refused := sqlerrm like 'A trip that is created moves to assigned next%';
    end;
    if not refused then raise exception 'FAIL: driver skipped from created to paid'; end if;
    raise notice '  PASS  Driver: cannot skip a stage';
  end $$;

  select _ck('Driver: can still take the next step',
    (advance_trip(current_setting('waybill_test.early')::uuid, 'assigned')).state = 'assigned');

  do $$
  declare refused boolean := false;
  begin
    begin
      perform advance_trip(current_setting('waybill_test.pod')::uuid, 'verified');
    exception when others then refused := sqlerrm like 'The office takes the trip from here%';
    end;
    if not refused then raise exception 'FAIL: driver verified their own proof of delivery'; end if;
    raise notice '  PASS  Driver: cannot verify their own proof of delivery';
  end $$;

  do $$
  declare refused boolean := false;
  begin
    begin
      update trips set at_loading_at = now() - interval '3 days'
       where id = current_setting('waybill_test.pod')::uuid;
    exception when others then refused := sqlerrm like 'A trip moves only through its next step%';
    end;
    if not refused then raise exception 'FAIL: driver backdated the loading arrival'; end if;
    raise notice '  PASS  Driver: cannot rewrite the clocks detention is billed from';
  end $$;
rollback;

begin;
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000004","role":"authenticated"}';

  select _ck('Accountant: reads trip commercials',
    (select count(*) from trip_commercials) > 0);

  do $$
  declare n int;
  begin
    update trip_commercials set agreed_rate = 1
     where trip_id = (select trip_id from trip_commercials order by trip_id limit 1);
    get diagnostics n = row_count;
    if n <> 0 then raise exception 'FAIL: accountant wrote a trip rate'; end if;
    raise notice '  PASS  Accountant: cannot set a trip rate';
  end $$;
rollback;

-- A proposal on a billed trip, and one on a verified trip about to be invoiced.
begin;
  set local role postgres;
  do $$
  declare v_billed uuid; v_verified uuid;
  begin
    select id into v_billed from trips
     where tenant_id = '11111111-1111-1111-1111-111111111111' and deleted_at is null
       and state in ('invoiced', 'paid')
       and not exists (select 1 from trip_change_requests r where r.trip_id = trips.id and r.status = 'pending')
     order by id limit 1;
    select id into v_verified from trips
     where tenant_id = '11111111-1111-1111-1111-111111111111' and deleted_at is null
       and state not in ('invoiced', 'paid', 'cancelled') and not awaiting_approval
       and not exists (select 1 from trip_change_requests r where r.trip_id = trips.id and r.status = 'pending')
     order by id limit 1;
    update trips set state = 'verified' where id = v_verified;
    insert into trip_change_requests (id, tenant_id, trip_id, proposed, status, submitted_by) values
      ('c0000000-0000-4000-8000-0000000000c2', '11111111-1111-1111-1111-111111111111', v_billed,
       '{"destination":"Fujairah"}', 'pending', 'a0000000-0000-0000-0000-000000000005'),
      ('c0000000-0000-4000-8000-0000000000c3', '11111111-1111-1111-1111-111111111111', v_verified,
       '{"destination":"Fujairah"}', 'pending', 'a0000000-0000-0000-0000-000000000005');
    perform set_config('waybill_test.verified', v_verified::text, true);
  end $$;

  set local role authenticated;
  set local request.jwt.claims = '{"sub":"a0000000-0000-0000-0000-000000000001","role":"authenticated"}';

  do $$
  declare refused boolean := false;
  begin
    begin
      perform decide_trip_change('c0000000-0000-4000-8000-0000000000c2', true);
    exception when others then refused := sqlerrm like 'This trip is already billed%';
    end;
    if not refused then raise exception 'FAIL: applied a change to a billed trip'; end if;
    raise notice '  PASS  Office: cannot apply a change to a billed trip';
  end $$;

  do $$
  begin
    perform decide_trip_change('c0000000-0000-4000-8000-0000000000c2', false);
    if (select status from trip_change_requests
         where id = 'c0000000-0000-4000-8000-0000000000c2') <> 'rejected' then
      raise exception 'FAIL: rejecting left the change pending';
    end if;
    raise notice '  PASS  Office: rejecting closes a change on a billed trip';
  end $$;

  do $$
  declare refused boolean := false;
  begin
    begin
      perform mark_trips_invoiced(array[current_setting('waybill_test.verified')::uuid]);
    exception when others then refused := sqlerrm like '%has a change from the driver waiting%';
    end;
    if not refused then raise exception 'FAIL: invoiced a trip with a change waiting'; end if;
    raise notice '  PASS  Office: cannot invoice a trip with a change waiting';
  end $$;

  do $$
  begin
    update trip_commercials set card_rate = 900
     where trip_id = current_setting('waybill_test.verified')::uuid;
    perform save_trip_commercials(current_setting('waybill_test.verified')::uuid, '{"card_rate": null}');
    if (select card_rate from trip_commercials
         where trip_id = current_setting('waybill_test.verified')::uuid) is not null then
      raise exception 'FAIL: clearing the rate-card price kept the old one';
    end if;
    raise notice '  PASS  Office: a cleared rate-card price is written as cleared';
  end $$;

  do $$
  declare v_trip uuid; refused boolean := false;
  begin
    insert into trips (tenant_id, trip_no, customer_id, origin, destination, awaiting_approval)
    values ('11111111-1111-1111-1111-111111111111', 'TR-SUITE-0001',
            (select id from customers where deleted_at is null order by id limit 1),
            'Jebel Ali', 'Abu Dhabi', true)
    returning id into v_trip;

    begin
      perform save_trip_commercials(v_trip, '{"agreed_rate": 0}', true);
    exception when others then refused := sqlerrm like 'Set the agreed rate%';
    end;
    if not refused or not (select awaiting_approval from trips where id = v_trip) then
      raise exception 'FAIL: an office trip went live without a rate';
    end if;

    perform save_trip_commercials(v_trip, '{"agreed_rate": 1500}', true);
    if (select awaiting_approval from trips where id = v_trip) then
      raise exception 'FAIL: an office trip with a rate stayed held';
    end if;
    raise notice '  PASS  Office: a new trip goes live only with its rate';
  end $$;

  -- The creator comes from the sign-in, whatever the insert claims, and stays.
  do $$
  declare v_trip uuid;
  begin
    insert into trips (tenant_id, trip_no, customer_id, origin, destination, created_by)
    values ('11111111-1111-1111-1111-111111111111', 'TR-SUITE-0002',
            (select id from customers where deleted_at is null order by id limit 1),
            'Jebel Ali', 'Sharjah', 'a0000000-0000-0000-0000-000000000005')
    returning id into v_trip;
    if (select created_by from trips where id = v_trip) is distinct from auth.uid() then
      raise exception 'FAIL: a trip recorded a creator other than the person signed in';
    end if;
    update trips set created_by = 'a0000000-0000-0000-0000-000000000005' where id = v_trip;
    if (select created_by from trips where id = v_trip) is distinct from auth.uid() then
      raise exception 'FAIL: a trip''s creator was rewritten';
    end if;
    raise notice '  PASS  Office: a trip records who created it, and that cannot be rewritten';
  end $$;
rollback;

select _ck('Creator is stamped on trips, partner transactions and driver float',
  (select count(*) from pg_trigger
    where not tgisinternal and tgfoid = 'stamp_created_by'::regproc
      and tgrelid::regclass::text in ('trips', 'partner_transactions', 'driver_float')) = 3);

select '';
select '  Structure -----------------------------------------------------------';
select _ck('Every table has tenant_id and forced RLS',
  not exists (select 1 from check_tenant_isolation()));

select '';
select '  All isolation checks passed.';
select '';

drop function _ck(text, boolean);
