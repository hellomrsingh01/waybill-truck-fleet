-- Workshop stock. Quantity and the reorder level decide the status
-- shown on the inventory page. Cost stays on the row so stock value
-- is quantity times unit cost, not a separate ledger.

create table parts (
  id                 uuid primary key default gen_random_uuid(),
  tenant_id          uuid not null references tenants(id) on delete cascade,
  sku                text not null,
  name               text not null,
  category           text not null,
  unit               text not null default 'piece',
  description        text,
  compatible_makes   text,
  compatible_models  text,
  quantity           numeric(14,2) not null default 0,
  reorder_level      numeric(14,2) not null default 5,
  reorder_qty        numeric(14,2) not null default 10,
  unit_cost          numeric(14,2) not null default 0,
  selling_price      numeric(14,2) not null default 0,
  vendor_id          uuid,
  supplier_sku       text,
  supplier_contact   text,
  location           text,
  shelf              text,
  is_active          boolean not null default true,
  notes              text,
  last_used_on       date,
  deleted_at         timestamptz,
  void_reason        text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (tenant_id, id),
  unique (tenant_id, sku),
  constraint parts_vendor_fk
    foreign key (tenant_id, vendor_id) references vendors (tenant_id, id),
  constraint parts_category_chk
    check (category in ('engine', 'brakes', 'tyres', 'electrical', 'filters', 'transmission', 'body', 'hydraulics', 'general')),
  constraint parts_unit_chk
    check (unit in ('piece', 'set', 'litre', 'kg', 'metre', 'box'))
);

alter table parts enable row level security;
alter table parts force row level security;

create policy parts_tenant on parts
  for all to authenticated
  using (tenant_id = (select auth_tenant_id()))
  with check (tenant_id = (select auth_tenant_id()));

grant select, insert, update on parts to authenticated;
select attach_standard_triggers('parts');
