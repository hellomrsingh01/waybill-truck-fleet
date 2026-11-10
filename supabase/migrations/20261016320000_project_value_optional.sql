-- Project value is optional on the new-project form. A blank field arrives as
-- null, which the not-null column refused, so leaving it empty failed the
-- save. Unknown is not the same as zero; let it be null.

alter table projects alter column contract_value drop not null;
