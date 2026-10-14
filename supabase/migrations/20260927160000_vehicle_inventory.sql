-- ============================================================================
-- WAYBILL · Vehicle inventory
--
-- Brings the fleet register up to the field coverage a Gulf operator actually
-- needs: fuel type, equipment type, the company's own asset identifiers, and
-- the eleven site-access documents a truck needs before it can enter an oil
-- field or a port.
-- ============================================================================

create type fuel_type as enum ('diesel','petrol','electric','hybrid','cng','lpg');

-- Their statuses, plus the two a haulage fleet needs that a rental fleet does
-- not. `on_trip` is ours: a truck carrying somebody's cargo, not one out on
-- hire. `available` and `on_trip` are set by the trip state machine; the rest
-- are set by a person.
alter type vehicle_status add value if not exists 'breakdown';
alter type vehicle_status add value if not exists 'document_expiry';
alter type vehicle_status add value if not exists 'returned';
alter type vehicle_status add value if not exists 'inactive';
alter table vehicles
  add column if not exists company_vehicle_id text,
  add column if not exists asset_id           text,
  add column if not exists fuel               fuel_type not null default 'diesel',
  add column if not exists equipment_type     text,
  add column if not exists tag                text,
  add column if not exists engine_no          text,
  add column if not exists gvw_kg             numeric(10,0),
  add column if not exists seats              int;

comment on column vehicles.company_vehicle_id is
  'The fleet''s own internal identifier, distinct from our code and the plate.';
comment on column vehicles.tag is
  'Reporting tag carried onto supplier bill lines when exported to accounting.';

create unique index if not exists vehicles_company_id_uniq
  on vehicles (tenant_id, company_vehicle_id)
  where company_vehicle_id is not null and deleted_at is null;

create index if not exists vehicles_fuel_idx      on vehicles (tenant_id, fuel);
create index if not exists vehicles_equipment_idx on vehicles (tenant_id, equipment_type);

-- ---------------------------------------------------------------------------
-- The documents a vehicle needs to be let onto a site.
--
-- Registration, insurance and inspection are universal. The rest are Gulf
-- site-access requirements: CICPA for port and critical-infrastructure areas,
-- a spark arrestor and valve certificate for oil and gas fields, IVMS for
-- monitored-driving contracts.
-- ---------------------------------------------------------------------------
create table vehicle_doc_types (
  code        text primary key,
  short_label text not null,
  label       text not null,
  sort_order  int  not null,
  required    boolean not null default true,
  note        text
);

insert into vehicle_doc_types (code, short_label, label, sort_order, required, note) values
  ('registration','REG','Vehicle registration',1,true,'Mulkiya / Istimara'),
  ('insurance','INS','Insurance',2,true,null),
  ('inspection','INSP','Periodic inspection',3,true,'Annual roadworthiness test'),
  ('certification','CERT','Third-party certification',4,false,'Load test or equipment certificate'),
  ('cicpa','CICPA','CICPA pass',5,false,'Port and critical-infrastructure access'),
  ('gate_pass','GATE','Gate pass',6,false,'Site-specific entry permit'),
  ('zii','ZII','ZII permit',7,false,null),
  ('spark_arrestor','SPARK','Spark arrestor certificate',8,false,'Required on oil and gas sites'),
  ('valve','VALVE','Valve certificate',9,false,null),
  ('ivms','IVMS','IVMS certificate',10,false,'In-vehicle monitoring, required by some contracts'),
  ('safety_contract','S.CON','Safety contract',11,false,null)
on conflict (code) do nothing;

alter table vehicle_doc_types enable row level security;
alter table vehicle_doc_types force  row level security;
create policy doc_types_read on vehicle_doc_types
  for select to authenticated using (true);

-- Map a free-text doc_type onto one of the codes above, so documents entered
-- before this existed still score.
create or replace function vehicle_doc_code(p_type text) returns text
language sql immutable as $$
  select case
    when p_type ilike '%registration%' or p_type ilike '%mulkiya%' or p_type ilike '%istimara%' then 'registration'
    when p_type ilike '%insurance%'                        then 'insurance'
    when p_type ilike '%inspection%' or p_type ilike '%fitness%' then 'inspection'
    when p_type ilike '%cicpa%'                            then 'cicpa'
    when p_type ilike '%gate%'                             then 'gate_pass'
    when p_type ilike '%zii%'                              then 'zii'
    when p_type ilike '%spark%'                            then 'spark_arrestor'
    when p_type ilike '%valve%'                            then 'valve'
    when p_type ilike '%ivms%'                             then 'ivms'
    when p_type ilike '%safety%'                           then 'safety_contract'
    when p_type ilike '%cert%'                             then 'certification'
    else null
  end
$$;

-- `document_state` reads current_date, so it is stable, not immutable — an
-- immutable marking lets the planner fold today's date into a cached plan and
-- a pooled connection then keeps yesterday's answer. The compliance matrix
-- below depends on it being right.
create or replace function document_state(p_expires date) returns doc_status
language sql stable as $$
  select case
    when p_expires is null then 'missing'::doc_status
    when p_expires < current_date then 'expired'::doc_status
    when p_expires <= current_date + 60 then 'expiring'::doc_status
    else 'valid'::doc_status
  end
$$;

-- The governing document for a (vehicle, type) pair is the one with the
-- furthest expiry: a renewal supersedes the certificate it replaces, and the
-- superseded copy stays on file without dragging the score down.
create or replace view vehicle_doc_current with (security_invoker = true) as
select distinct on (d.vehicle_id, vehicle_doc_code(d.doc_type))
  d.tenant_id,
  d.vehicle_id,
  vehicle_doc_code(d.doc_type) as code,
  d.id       as document_id,
  d.doc_type,
  d.number,
  d.issuing_authority,
  d.issued_on,
  d.expires_on,
  d.renewal_cost,
  d.file_path,
  d.notes,
  document_state(d.expires_on)::text as state,
  d.expires_on - current_date        as days_left
from documents d
-- A retired vehicle's papers are kept, but they stop counting: the document
-- list and the compliance matrix are about the fleet that runs today.
join vehicles v on v.id = d.vehicle_id and v.deleted_at is null
where d.owner_kind = 'vehicle' and d.deleted_at is null
  and vehicle_doc_code(d.doc_type) is not null
order by d.vehicle_id, vehicle_doc_code(d.doc_type), d.expires_on desc nulls last;

-- ---------------------------------------------------------------------------
-- The compliance matrix: one row per vehicle, one column per document type,
-- plus the score the fleet is judged on.
-- ---------------------------------------------------------------------------
create or replace view vehicle_compliance with (security_invoker = true) as
select
  v.id, v.tenant_id, v.code as vehicle_code, v.plate, v.make, v.model,
  v.company_vehicle_id, v.equipment_type, v.status,
  jsonb_object_agg(t.code, coalesce(c.state, 'missing'))          as states,
  jsonb_object_agg(t.code, c.days_left)                           as days_left,
  -- A document counts toward the score when the vehicle is expected to hold
  -- it: the universal three, plus any site permit this vehicle has actually
  -- been issued. A trailer is not marked down for having no CICPA pass, but a
  -- truck whose CICPA pass has lapsed is.
  jsonb_object_agg(t.code, t.required or c.document_id is not null) as applicable,
  count(*) filter (
    where (t.required or c.document_id is not null)
      and c.document_id is not null and c.state <> 'expired'
  )                                                               as held,
  count(*) filter (where t.required or c.document_id is not null)  as total,
  count(*) filter (where t.required and c.document_id is null)     as missing_required,
  count(*) filter (where c.document_id is null)                    as missing_any,
  count(*) filter (where c.state = 'expired')                      as expired,
  count(*) filter (where c.state = 'expiring')                     as expiring
from vehicles v
cross join vehicle_doc_types t
left join vehicle_doc_current c
  on c.tenant_id = v.tenant_id and c.vehicle_id = v.id and c.code = t.code
where v.deleted_at is null
group by v.id, v.tenant_id, v.code, v.plate, v.make, v.model,
         v.company_vehicle_id, v.equipment_type, v.status;

-- ---------------------------------------------------------------------------
-- Everything the vehicles tab needs in one read: status, who is on it, and
-- the document closest to lapsing.
-- ---------------------------------------------------------------------------
create or replace view vehicle_inventory with (security_invoker = true) as
with live as (
  select distinct on (t.vehicle_id)
    t.vehicle_id, t.trip_no, t.state, t.planned_for, t.driver_id
  from trips t
  where t.deleted_at is null
    and t.state in ('assigned','accepted','at_loading','loaded','in_transit','at_unloading')
  order by t.vehicle_id, t.planned_for desc
),
soonest as (
  select distinct on (c.vehicle_id)
    c.vehicle_id, c.code, c.doc_type, c.expires_on, c.days_left, c.state
  from vehicle_doc_current c
  where c.expires_on is not null
  order by c.vehicle_id, c.expires_on
)
select
  v.id, v.tenant_id, v.code, v.plate, v.kind, v.make, v.model, v.year,
  v.vin, v.engine_no, v.company_vehicle_id, v.asset_id, v.fuel,
  v.equipment_type, v.tag, v.status, v.odometer, v.ownership, v.notes,
  v.capacity_tons, v.gvw_kg, v.seats, v.axle_config, v.tank_litres,
  v.baseline_l_per_100km, v.monthly_depreciation, v.monthly_insurance,
  v.purchase_cost, v.purchase_date, v.created_at,
  d.full_name  as assigned_driver,
  d.id         as assigned_driver_id,
  live.trip_no as assigned_trip,
  live.state   as trip_state,
  soonest.code       as next_expiry_code,
  soonest.doc_type   as next_expiry_type,
  soonest.expires_on as next_expiry,
  soonest.days_left  as next_expiry_days,
  soonest.state      as next_expiry_state,
  vc.held, vc.total, vc.missing_required, vc.missing_any,
  vc.expired  as expired_docs,
  vc.expiring as expiring_docs
from vehicles v
left join live       on live.vehicle_id = v.id
left join drivers d  on d.id = live.driver_id
left join soonest    on soonest.vehicle_id = v.id
left join vehicle_compliance vc on vc.id = v.id
where v.deleted_at is null;

grant select on vehicle_doc_types, vehicle_doc_current, vehicle_compliance,
  vehicle_inventory to authenticated;

-- ---------------------------------------------------------------------------
-- The structural guard learns about the new reference table.
--
-- Two changes: `vehicle_doc_types` joins the exempt list (document types are
-- the same everywhere — a spark arrestor certificate is not one company's
-- idea), and the tenant_id test now actually tests for tenant_id. It read
-- `column_name in ('tenant_id','id')`, which any table with an id column
-- satisfied, so a new untenanted table with an id would have passed the check
-- it exists to fail. `tenants` is the one table that legitimately has no
-- tenant_id — its own id IS the tenant id — so it is named here rather than
-- waved through by a condition loose enough to cover everything.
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
      'platform_admins','country_templates',
      'vehicle_doc_types'
    )
    and (
      not c.relrowsecurity
      or not c.relforcerowsecurity
      or (c.relname <> 'tenants' and not exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = c.relname
          and column_name = 'tenant_id'
      ))
    );
$$;
