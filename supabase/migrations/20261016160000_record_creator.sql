-- Who created a row was never recorded. trips, partner_transactions and
-- driver_float each have a created_by column, and nothing filled it: the
-- generic writer does not send it, and it should not be the browser's to send.
--
-- The database stamps it from the sign-in instead, on every insert, so no
-- write path can forget it or claim someone else. Once set it cannot be
-- rewritten. auth.uid() is null for the seed and other system sessions, which
-- keep whatever they set.

create or replace function stamp_created_by() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
  else
    new.created_by := old.created_by;
  end if;
  return new;
end $$;

create trigger trips_created_by
  before insert or update on trips
  for each row execute function stamp_created_by();

create trigger partner_transactions_created_by
  before insert or update on partner_transactions
  for each row execute function stamp_created_by();

create trigger driver_float_created_by
  before insert or update on driver_float
  for each row execute function stamp_created_by();

-- Rows already made in the app: the audit log recorded who inserted each one,
-- so take it from there rather than guessing. Rows with no recorded actor (the
-- seed) stay blank. driver_float is left alone: an update there re-runs its
-- ledger posting and period lock, and none of its rows has a recorded actor.
update trips t set created_by = a.actor_id
from (
  select distinct on (record_id) record_id, actor_id
  from audit_log
  where table_name = 'trips' and action ilike 'insert%' and actor_id is not null
  order by record_id, at
) a
where t.id = a.record_id and t.created_by is null;

update partner_transactions p set created_by = a.actor_id
from (
  select distinct on (record_id) record_id, actor_id
  from audit_log
  where table_name = 'partner_transactions' and action ilike 'insert%' and actor_id is not null
  order by record_id, at
) a
where p.id = a.record_id and p.created_by is null;
