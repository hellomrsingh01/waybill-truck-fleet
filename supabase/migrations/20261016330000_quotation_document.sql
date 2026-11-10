-- The tax quotation is a paper document: parties, a price schedule, and two
-- lists of terms. The schedule stays in quotation_lines; the rest hangs on
-- the quotation so one save writes the sheet.

alter table quotations
  add column subject text,
  add column site text,
  add column validity_note text,
  add column from_name text,
  add column from_tel text,
  add column from_mob text,
  add column from_email text,
  add column to_company text,
  add column to_attention text,
  add column to_tel text,
  add column to_email text,
  add column show_dhafra boolean not null default false,
  add column show_mob_demob boolean not null default false,
  add column signatory text,
  add column terms jsonb not null default '[]'::jsonb,
  add column extra_terms jsonb not null default '[]'::jsonb;

alter table quotation_lines add column duration text;

-- A saved sheet replaces its lines. The parent quotation is voided, never deleted.
grant select, insert, update, delete on quotation_lines to authenticated;
