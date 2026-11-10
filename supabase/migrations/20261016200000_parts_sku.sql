-- A voided part keeps its row, so the product number must be free to
-- use again. Uniqueness applies only while the part is still live.

alter table parts drop constraint parts_tenant_id_sku_key;

create unique index parts_sku_live
  on parts (tenant_id, sku)
  where deleted_at is null;
