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
  insert into trips (id, tenant_id, trip_no, customer_id, origin, destination, planned_for, agreed_rate)
  values ('11111111-aaaa-4aaa-aaaa-aaaaaaaaaaaa','11111111-1111-1111-1111-111111111111',
          'TR-FILE-TEST','e0000000-0000-0000-0000-000000000001','A','B',current_date,100);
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
select '  Structure -----------------------------------------------------------';
select _ck('Every table has tenant_id and forced RLS',
  not exists (select 1 from check_tenant_isolation()));

select '';
select '  All isolation checks passed.';
select '';

drop function _ck(text, boolean);
