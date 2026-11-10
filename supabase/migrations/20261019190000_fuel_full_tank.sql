-- A fill can be marked as having filled the tank. Older rows stay unmarked:
-- litres and cost alone do not say the tank was full.

alter table fuel_logs
  add column full_tank boolean not null default false;
