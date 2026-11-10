-- Billing can be left unset, and a project can be paused or cancelled.
-- Description is the note on the new-project form.

alter table projects add column description text;
alter table projects alter column billing_type drop not null;
alter table projects alter column billing_type drop default;

alter table projects drop constraint projects_billing_chk;
alter table projects add constraint projects_billing_chk
  check (billing_type is null or billing_type in (
    'Fixed Price', 'Time and Material', 'Daily', 'Monthly', 'Hourly'
  ));

alter table projects drop constraint projects_status_chk;
alter table projects add constraint projects_status_chk
  check (status in ('planning', 'active', 'on_hold', 'completed', 'cancelled'));
