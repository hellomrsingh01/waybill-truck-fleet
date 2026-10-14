-- ============================================================================
-- WAYBILL · Trip attachments
--
-- A trip's paperwork — the signed delivery note, a photo of the load, the
-- weighbridge ticket — is the evidence behind the invoice. Until now the
-- schema recorded a `file_path` and nothing put a file there.
--
-- Files live in Supabase Storage, not in the database. The row here is the
-- record; the object is the file. Both are tenant-scoped, and the storage
-- policies below are the half people forget: without them the bucket is a hole
-- straight through the tenant wall, however careful the table is.
-- ============================================================================

create type attachment_kind as enum ('pod', 'photo', 'document', 'weighbridge', 'other');

create table trip_attachments (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  trip_id     uuid not null,
  kind        attachment_kind not null default 'document',
  -- The object key inside the bucket. Always `<tenant>/<trip>/<uuid>-<name>`,
  -- which is what the storage policies match on.
  path        text not null,
  file_name   text not null,
  mime_type   text,
  size_bytes  bigint,
  caption     text,
  uploaded_by uuid,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz,
  void_reason text,
  unique (tenant_id, id),
  unique (tenant_id, path),
  constraint trip_attachments_trip_fk
    foreign key (tenant_id, trip_id) references trips (tenant_id, id) on delete cascade,
  constraint trip_attachments_uploader_fk
    foreign key (tenant_id, uploaded_by) references profiles (tenant_id, id),
  -- The path must begin with the owning tenant, or the storage policies and
  -- the row would disagree about who the file belongs to.
  constraint trip_attachments_path_scoped
    check (path like tenant_id::text || '/%')
);

comment on table trip_attachments is
  'Files attached to a trip. The row is the record; the object lives in the trip-files bucket.';

create index trip_attachments_trip_idx on trip_attachments (tenant_id, trip_id)
  where deleted_at is null;

alter table trip_attachments enable row level security;
alter table trip_attachments force  row level security;

-- Everyone in the tenant may read; a driver may read and attach to their own
-- trips, which is the whole point of proof of delivery.
create policy trip_attachments_read on trip_attachments
  for select to authenticated
  using (
    tenant_id = auth_tenant_id()
    and (
      auth_role() <> 'driver'
      or exists (
        select 1 from trips t
        where t.id = trip_attachments.trip_id and t.driver_id = auth_driver_id()
      )
    )
  );

create policy trip_attachments_write on trip_attachments
  for insert to authenticated
  with check (
    tenant_id = auth_tenant_id()
    and (
      auth_role() <> 'driver'
      or exists (
        select 1 from trips t
        where t.id = trip_attachments.trip_id and t.driver_id = auth_driver_id()
      )
    )
  );

create policy trip_attachments_update on trip_attachments
  for update to authenticated
  using (tenant_id = auth_tenant_id())
  with check (tenant_id = auth_tenant_id());

-- attach_standard_triggers adds both the touch trigger and the audit trigger;
-- adding a touch trigger by hand as well would collide on the name.
select attach_standard_triggers('trip_attachments');

grant select, insert, update on trip_attachments to authenticated;

-- ---------------------------------------------------------------------------
-- The bucket, and the policies that make it obey the same wall as the tables.
--
-- Private: nothing is served by public URL. The app hands out short-lived
-- signed URLs instead, so a link copied out of the page stops working.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'trip-files', 'trip-files', false,
  20 * 1024 * 1024,
  array[
    'image/jpeg','image/png','image/webp','image/heic','image/heif',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain','text/csv'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Every object key starts with the owning tenant's id, so one comparison on
-- the first path segment is the whole of the isolation rule. `public.` is
-- spelled out because a storage policy does not run with our search_path.
create policy trip_files_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'trip-files'
    and (storage.foldername(name))[1] = public.auth_tenant_id()::text
  );

create policy trip_files_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'trip-files'
    and (storage.foldername(name))[1] = public.auth_tenant_id()::text
  );

create policy trip_files_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'trip-files'
    and (storage.foldername(name))[1] = public.auth_tenant_id()::text
  );

-- Deliberately no delete policy. Trip paperwork is evidence behind an invoice;
-- it is voided like every other record, and the object stays put. This is the
-- same commitment the rest of the schema makes.
