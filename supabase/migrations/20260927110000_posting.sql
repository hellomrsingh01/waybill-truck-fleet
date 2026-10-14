-- ============================================================================
-- WAYBILL · Posting engine
--
-- Documents post themselves. An invoice that is sent, a bill that is approved,
-- a payment that is received, an approved expense, a fuel fill — each writes a
-- balanced journal entry the moment it becomes real. Nobody keys a journal by
-- hand for ordinary trading, which is the only way the ledger stays true to the
-- operations it is supposed to describe.
-- ============================================================================

alter table expense_categories add column account_code text;

-- ---------------------------------------------------------------------------
-- A standard chart for a road-freight business
-- ---------------------------------------------------------------------------
create or replace function seed_chart_of_accounts(p_tenant uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into accounts (tenant_id, code, name, type, side, parent_code, is_header, is_system)
  select p_tenant, c.code, c.name, c.type::account_type, c.side::normal_side, c.parent, c.hdr, true
  from (values
    ('1000','Assets','asset','debit',null,true),
    ('1100','Current assets','asset','debit','1000',true),
    ('1110','Cash in hand','asset','debit','1100',false),
    ('1120','Bank','asset','debit','1100',false),
    ('1130','Accounts receivable','asset','debit','1100',false),
    ('1140','Driver cash floats','asset','debit','1100',false),
    ('1150','VAT recoverable','asset','debit','1100',false),
    ('1160','Prepayments and deposits','asset','debit','1100',false),
    ('1200','Non-current assets','asset','debit','1000',true),
    ('1210','Motor vehicles','asset','debit','1200',false),
    ('1215','Accumulated depreciation','asset','credit','1200',false),
    ('1220','Trailers','asset','debit','1200',false),
    ('1290','Other equipment','asset','debit','1200',false),

    ('2000','Liabilities','liability','credit',null,true),
    ('2100','Current liabilities','liability','credit','2000',true),
    ('2110','Accounts payable','liability','credit','2100',false),
    ('2120','VAT payable','liability','credit','2100',false),
    ('2130','Accruals','liability','credit','2100',false),
    ('2140','Salaries payable','liability','credit','2100',false),
    ('2200','Non-current liabilities','liability','credit','2000',true),
    ('2210','Vehicle finance','liability','credit','2200',false),

    ('3000','Equity','equity','credit',null,true),
    ('3100','Partner capital','equity','credit','3000',false),
    ('3200','Partner current accounts','equity','credit','3000',false),
    ('3300','Retained earnings','equity','credit','3000',false),

    ('4000','Income','income','credit',null,true),
    ('4100','Freight revenue','income','credit','4000',false),
    ('4110','Detention and waiting','income','credit','4000',false),
    ('4190','Other income','income','credit','4000',false),

    ('5000','Direct costs','expense','debit',null,true),
    ('5100','Fuel','expense','debit','5000',false),
    ('5110','Tolls and road charges','expense','debit','5000',false),
    ('5120','Driver wages','expense','debit','5000',false),
    ('5130','Driver per diem','expense','debit','5000',false),
    ('5140','Subcontract carriers','expense','debit','5000',false),
    ('5150','Border and customs','expense','debit','5000',false),
    ('5160','Loading and labour','expense','debit','5000',false),

    ('6000','Operating expenses','expense','debit',null,true),
    ('6100','Repairs and maintenance','expense','debit','6000',false),
    ('6110','Tyres','expense','debit','6000',false),
    ('6120','Insurance','expense','debit','6000',false),
    ('6130','Registration and permits','expense','debit','6000',false),
    ('6140','Traffic fines','expense','debit','6000',false),
    ('6200','Office salaries','expense','debit','6000',false),
    ('6210','Rent','expense','debit','6000',false),
    ('6220','Utilities and telephone','expense','debit','6000',false),
    ('6230','Professional fees','expense','debit','6000',false),
    ('6240','Bank charges','expense','debit','6000',false),
    ('6900','Depreciation','expense','debit','6000',false)
  ) as c(code,name,type,side,parent,hdr)
  on conflict (tenant_id, code) do nothing;

  -- point each expense category at the account it belongs in
  update expense_categories set account_code = m.code
  from (values
    ('fuel','5100'),('toll','5110'),('border','5150'),('parking','5110'),
    ('fine','6140'),('repair','6100'),('perdiem','5130'),('loading','5160'),
    ('office','6210'),('salary','6200'),('insurance','6120')
  ) as m(cat, code)
  where expense_categories.tenant_id = p_tenant and expense_categories.code = m.cat;
end $$;

create or replace function acct(p_tenant uuid, p_code text) returns uuid
language sql stable security definer set search_path = public as $$
  select id from accounts where tenant_id = p_tenant and code = p_code
$$;

-- ---------------------------------------------------------------------------
-- Writing an entry. Lines arrive as JSON so callers stay readable.
-- ---------------------------------------------------------------------------
create or replace function post_entry(
  p_tenant  uuid,
  p_date    date,
  p_source  journal_source,
  p_memo    text,
  p_lines   jsonb,
  p_ref     text default null,
  p_invoice uuid default null,
  p_bill    uuid default null,
  p_payment uuid default null,
  p_expense uuid default null,
  p_fuel    uuid default null,
  p_trip    uuid default null,
  p_post    boolean default true
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_entry uuid;
  l       jsonb;
  v_acct  uuid;
begin
  insert into journal_entries (tenant_id, entry_no, entry_date, source, memo, reference,
                               invoice_id, bill_id, payment_id, expense_id, fuel_id, trip_id,
                               status)
  values (p_tenant, next_journal_no(p_tenant), p_date, p_source, p_memo, p_ref,
          p_invoice, p_bill, p_payment, p_expense, p_fuel, p_trip, 'draft')
  returning id into v_entry;

  for l in select * from jsonb_array_elements(p_lines)
  loop
    v_acct := acct(p_tenant, l ->> 'code');
    if v_acct is null then
      raise exception 'No account % in the chart of accounts', l ->> 'code';
    end if;
    insert into journal_lines (tenant_id, entry_id, account_id, debit, credit, memo,
                               vehicle_id, driver_id, customer_id, vendor_id, trip_id)
    values (p_tenant, v_entry, v_acct,
            coalesce((l ->> 'debit')::numeric, 0),
            coalesce((l ->> 'credit')::numeric, 0),
            l ->> 'memo',
            nullif(l ->> 'vehicle','')::uuid,
            nullif(l ->> 'driver','')::uuid,
            nullif(l ->> 'customer','')::uuid,
            nullif(l ->> 'vendor','')::uuid,
            nullif(l ->> 'trip','')::uuid);
  end loop;

  if p_post then
    update journal_entries set status = 'posted' where id = v_entry;
  end if;
  return v_entry;
end $$;

/** Reverse a posted entry rather than editing it. */
create or replace function reverse_entry(p_entry uuid, p_reason text) returns uuid
language plpgsql security invoker set search_path = public, auth as $$
declare e journal_entries; v_new uuid;
begin
  select * into e from journal_entries where id = p_entry;
  if not found then raise exception 'Entry not found'; end if;
  if e.status <> 'posted' then raise exception 'Only a posted entry can be reversed'; end if;

  insert into journal_entries (tenant_id, entry_no, entry_date, source, memo, reference,
                               reverses_id, status)
  values (e.tenant_id, next_journal_no(e.tenant_id), current_date, e.source,
          'Reversal of ' || e.entry_no || ' — ' || p_reason, e.reference, e.id, 'draft')
  returning id into v_new;

  insert into journal_lines (tenant_id, entry_id, account_id, debit, credit, memo,
                             vehicle_id, driver_id, customer_id, vendor_id, trip_id)
  select l.tenant_id, v_new, l.account_id, l.credit, l.debit, l.memo,
         l.vehicle_id, l.driver_id, l.customer_id, l.vendor_id, l.trip_id
  from journal_lines l where l.entry_id = e.id;

  update journal_entries set status = 'posted' where id = v_new;
  return v_new;
end $$;

-- Idempotence: never post the same document twice.
create or replace function already_posted(p_col text, p_id uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare n int;
begin
  execute format(
    'select count(*) from journal_entries where %I = $1 and status = ''posted'' and reverses_id is null',
    p_col) into n using p_id;
  return n > 0;
end $$;

-- ---------------------------------------------------------------------------
-- Sales invoice:  Dr receivables · Cr revenue, detention and VAT
-- ---------------------------------------------------------------------------
create or replace function post_invoice() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_detention numeric(14,2);
  v_freight   numeric(14,2);
  v_lines     jsonb;
begin
  if new.status not in ('sent','part_paid','paid','overdue') then return new; end if;
  if already_posted('invoice_id', new.id) then return new; end if;

  select coalesce(sum(l.amount), 0) into v_detention
  from invoice_lines l where l.invoice_id = new.id and l.description ilike 'Detention%';
  v_freight := new.subtotal - v_detention;

  v_lines := jsonb_build_array(
    jsonb_build_object('code','1130','debit', new.total,
                       'memo','Invoice ' || new.invoice_no,
                       'customer', new.customer_id::text),
    jsonb_build_object('code','4100','credit', v_freight, 'memo','Freight',
                       'customer', new.customer_id::text)
  );
  if v_detention > 0 then
    v_lines := v_lines || jsonb_build_array(
      jsonb_build_object('code','4110','credit', v_detention, 'memo','Detention',
                         'customer', new.customer_id::text));
  end if;
  if new.tax_amount > 0 then
    v_lines := v_lines || jsonb_build_array(
      jsonb_build_object('code','2120','credit', new.tax_amount, 'memo','VAT on sales'));
  end if;

  perform post_entry(new.tenant_id, new.issued_on, 'invoice',
                     'Invoice ' || new.invoice_no, v_lines, new.invoice_no,
                     new.id, null, null, null, null, null);
  return new;
end $$;

create trigger invoices_post after insert or update of status on invoices
  for each row execute function post_invoice();

-- Payment received:  Dr bank · Cr receivables
create or replace function post_payment() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_cust uuid; v_no text;
begin
  if already_posted('payment_id', new.id) then return new; end if;
  select customer_id, invoice_no into v_cust, v_no from invoices where id = new.invoice_id;

  perform post_entry(new.tenant_id, new.received_on, 'payment_received',
    'Payment against ' || v_no,
    jsonb_build_array(
      jsonb_build_object('code', case when new.method = 'cash' then '1110' else '1120' end,
                         'debit', new.amount, 'memo','Receipt ' || coalesce(new.reference,'')),
      jsonb_build_object('code','1130','credit', new.amount,
                         'memo','Settles ' || v_no, 'customer', v_cust::text)),
    new.reference, new.invoice_id, null, new.id);
  return new;
end $$;

create trigger payments_post after insert on payments
  for each row execute function post_payment();

-- Supplier bill:  Dr cost and VAT · Cr payables
create or replace function post_bill() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_lines jsonb; v_line record; v_code text;
begin
  if new.status <> 'approved' then return new; end if;
  if already_posted('bill_id', new.id) then return new; end if;

  v_lines := '[]'::jsonb;
  for v_line in
    select bl.amount, bl.description, a.code
    from bill_lines bl left join accounts a on a.id = bl.account_id
    where bl.bill_id = new.id
  loop
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'code', coalesce(v_line.code, '6100'), 'debit', v_line.amount,
      'memo', v_line.description, 'vendor', new.vendor_id::text,
      'vehicle', coalesce(new.vehicle_id::text, '')));
  end loop;

  -- a bill with no itemisation still posts, against repairs by default
  if jsonb_array_length(v_lines) = 0 then
    v_lines := jsonb_build_array(jsonb_build_object(
      'code','6100','debit', new.subtotal, 'memo', coalesce(new.description, new.bill_no),
      'vendor', new.vendor_id::text, 'vehicle', coalesce(new.vehicle_id::text, '')));
  end if;

  if new.tax_amount > 0 then
    v_lines := v_lines || jsonb_build_array(
      jsonb_build_object('code','1150','debit', new.tax_amount, 'memo','VAT recoverable'));
  end if;
  v_lines := v_lines || jsonb_build_array(
    jsonb_build_object('code','2110','credit', new.total,
                       'memo','Bill ' || new.bill_no, 'vendor', new.vendor_id::text));

  perform post_entry(new.tenant_id, new.bill_date, 'supplier_bill',
                     'Bill ' || new.bill_no, v_lines, new.vendor_ref,
                     null, new.id, null, null, null, new.trip_id);
  return new;
end $$;

create trigger bills_post after insert or update of status on supplier_bills
  for each row execute function post_bill();

-- Payment made:  Dr payables · Cr bank
create or replace function post_bill_payment() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_vendor uuid; v_no text;
begin
  select vendor_id, bill_no into v_vendor, v_no from supplier_bills where id = new.bill_id;

  perform post_entry(new.tenant_id, new.paid_on, 'payment_made',
    'Paid ' || v_no,
    jsonb_build_array(
      jsonb_build_object('code','2110','debit', new.amount,
                         'memo','Settles ' || v_no, 'vendor', v_vendor::text),
      jsonb_build_object('code', case when new.method = 'cash' then '1110' else '1120' end,
                         'credit', new.amount, 'memo', coalesce(new.reference,''))),
    new.reference, null, new.bill_id);
  return new;
end $$;

create trigger bill_payments_post after insert on bill_payments
  for each row execute function post_bill_payment();

-- Approved expense:  Dr the category's account · Cr float, bank or payables
create or replace function post_expense() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_code text; v_credit text;
begin
  if new.status <> 'approved' then return new; end if;
  if already_posted('expense_id', new.id) then return new; end if;

  select coalesce(account_code, '6100') into v_code
  from expense_categories where id = new.category_id;
  v_code := coalesce(v_code, '6100');

  v_credit := case new.method
    when 'cash_float'   then '1140'
    when 'company_card' then '1120'
    when 'bank'         then '1120'
    when 'credit'       then '2110'
    when 'owner_paid'   then '3200'
    else '1110' end;

  perform post_entry(new.tenant_id, new.spent_on, 'expense', new.description,
    jsonb_build_array(
      jsonb_build_object('code', v_code, 'debit', new.base_amount, 'memo', new.description,
                         'vehicle', coalesce(new.vehicle_id::text,''),
                         'driver',  coalesce(new.driver_id::text,''),
                         'trip',    coalesce(new.trip_id::text,''),
                         'vendor',  coalesce(new.vendor_id::text,'')),
      jsonb_build_object('code', v_credit, 'credit', new.base_amount,
                         'memo', new.method,
                         'driver', coalesce(new.driver_id::text,''))),
    null, null, null, null, new.id, null, new.trip_id);
  return new;
end $$;

create trigger expenses_post after insert or update of status on expenses
  for each row execute function post_expense();

-- Fuel:  Dr fuel · Cr driver float
create or replace function post_fuel() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.amount <= 0 then return new; end if;
  if already_posted('fuel_id', new.id) then return new; end if;

  perform post_entry(new.tenant_id, new.filled_at::date, 'fuel',
    'Fuel · ' || coalesce(new.station, 'unspecified'),
    jsonb_build_array(
      jsonb_build_object('code','5100','debit', new.amount, 'memo','Diesel',
                         'vehicle', new.vehicle_id::text,
                         'driver', coalesce(new.driver_id::text,''),
                         'trip', coalesce(new.trip_id::text,'')),
      jsonb_build_object('code','1140','credit', new.amount, 'memo','Driver float',
                         'driver', coalesce(new.driver_id::text,''))),
    null, null, null, null, null, new.id, new.trip_id);
  return new;
end $$;

create trigger fuel_post after insert on fuel_logs
  for each row execute function post_fuel();

-- ---------------------------------------------------------------------------
-- Driver cash float movements.
--
-- Handing a driver cash moves an asset, it does not spend one: Dr his float,
-- Cr the bank. Only the cash actually leaving matters here — the 'expense'
-- kind mirrors an approved expense, which already credits the float, so
-- posting it again would double-count.
-- ---------------------------------------------------------------------------
create or replace function post_float() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_lines jsonb;
begin
  if new.kind = 'expense' then return new; end if;

  v_lines := case new.kind
    when 'advance' then jsonb_build_array(
      jsonb_build_object('code','1140','debit', new.amount, 'memo','Cash advanced',
                         'driver', new.driver_id::text),
      jsonb_build_object('code','1120','credit', new.amount, 'memo','From bank'))
    when 'return' then jsonb_build_array(
      jsonb_build_object('code','1110','debit', new.amount, 'memo','Cash returned'),
      jsonb_build_object('code','1140','credit', new.amount, 'memo','Float reduced',
                         'driver', new.driver_id::text))
    when 'deduction' then jsonb_build_array(
      jsonb_build_object('code','2140','debit', new.amount, 'memo','Recovered from pay',
                         'driver', new.driver_id::text),
      jsonb_build_object('code','1140','credit', new.amount, 'memo','Float reduced',
                         'driver', new.driver_id::text))
    else jsonb_build_array(
      jsonb_build_object('code','1140','debit', new.amount, 'memo','Float adjustment',
                         'driver', new.driver_id::text),
      jsonb_build_object('code','1110','credit', new.amount, 'memo','Cash'))
  end;

  perform post_entry(new.tenant_id, new.occurred_on, 'manual',
                     coalesce(new.note, 'Driver float ' || new.kind::text),
                     v_lines, null, null, null, null, null, null, new.trip_id);
  return new;
end $$;

create trigger driver_float_post after insert on driver_float
  for each row execute function post_float();
