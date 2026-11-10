-- A paper on an employee is either a general document or a training record.
-- Existing rows stay general. The name sits in title; doc_type stays the type.

alter table documents
  add column category text not null default 'general',
  add column title text;

alter table documents
  add constraint documents_category_chk
  check (category in ('general', 'training'));
