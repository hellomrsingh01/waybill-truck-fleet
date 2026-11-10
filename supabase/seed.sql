-- ============================================================================
-- WAYBILL · Demo seed
-- A UAE haulage business with two partners who do not entirely trust each
-- other, six trucks, six drivers, and ninety days of trading history.
-- ============================================================================


-- ---------------------------------------------------------------------------
-- Tenant
-- ---------------------------------------------------------------------------
insert into tenants (id, slug, name, legal_name, country, base_currency, timezone,
                     tax_label, tax_rate, tax_number, trade_licence, plan, vehicle_limit,
                     receipt_threshold, detention_free_hours, accent_color)
values ('11111111-1111-1111-1111-111111111111', 'alfalah',
        'Al Falah Transport', 'Al Falah Transport LLC', 'AE', 'AED', 'Asia/Dubai',
        'VAT', 5.00, '100234567800003', 'CN-1938472', 'growth', 25, 100, 2, '#2C5F8A');

-- A second tenant, so the isolation tests have something to prove.
insert into tenants (id, slug, name, country, base_currency, plan, vehicle_limit)
values ('22222222-2222-2222-2222-222222222222', 'gulfline', 'Gulf Line Cargo', 'AE', 'AED', 'starter', 5);

-- ---------------------------------------------------------------------------
-- Auth users. Password for every account: waybill123
-- ---------------------------------------------------------------------------
do $$
declare
  u record;
  v_pw text := crypt('waybill123', gen_salt('bf'));
begin
  for u in
    select * from (values
      ('a0000000-0000-0000-0000-000000000001'::uuid,'satnam@waybill.test','Satnam Singh','owner'),
      ('a0000000-0000-0000-0000-000000000002'::uuid,'ravi@waybill.test','Ravi Menon','partner'),
      ('a0000000-0000-0000-0000-000000000003'::uuid,'ops@waybill.test','Priya Nair','operations'),
      ('a0000000-0000-0000-0000-000000000004'::uuid,'accounts@waybill.test','Imran Qureshi','accountant'),
      ('a0000000-0000-0000-0000-000000000005'::uuid,'balwinder@waybill.test','Balwinder Singh','driver'),
      ('a0000000-0000-0000-0000-000000000006'::uuid,'mohammed@waybill.test','Mohammed Aslam','driver'),
      ('a0000000-0000-0000-0000-000000000007'::uuid,'mechanic@waybill.test','Fareed Khan','mechanic')
    ) as t(id,email,name,role)
  loop
    -- GoTrue scans these token columns into non-nullable Go strings, so they
    -- must be '' rather than NULL or every sign-in fails with a 500.
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
                            email_confirmed_at, created_at, updated_at,
                            raw_app_meta_data, raw_user_meta_data,
                            confirmation_token, recovery_token,
                            email_change, email_change_token_new, email_change_token_current,
                            phone_change, phone_change_token, reauthentication_token)
    values ('00000000-0000-0000-0000-000000000000', u.id, 'authenticated','authenticated',
            u.email, v_pw, now(), now() - interval '120 days', now(),
            '{"provider":"email","providers":["email"]}'::jsonb,
            jsonb_build_object('full_name', u.name),
            '', '', '', '', '', '', '', '');

    insert into auth.identities (id, user_id, identity_data, provider, provider_id, created_at, updated_at)
    values (gen_random_uuid(), u.id,
            jsonb_build_object('sub', u.id::text, 'email', u.email),
            'email', u.id::text, now(), now());

    insert into profiles (id, tenant_id, full_name, email, role, phone)
    values (u.id, '11111111-1111-1111-1111-111111111111', u.name, u.email,
            u.role::user_role,
            '+9715' || lpad((floor(random()*9000000)+1000000)::text, 7, '0'));
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Partners — 60 / 40, one of them drawing a working salary
-- ---------------------------------------------------------------------------
insert into partners (id, tenant_id, profile_id, name, email, ownership_pct, monthly_salary, joined_on)
values
 ('b0000000-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111',
  'a0000000-0000-0000-0000-000000000001','Satnam Singh','satnam@waybill.test', 60, 5000, '2021-03-01'),
 ('b0000000-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111',
  'a0000000-0000-0000-0000-000000000002','Ravi Menon','ravi@waybill.test', 40, 0, '2021-03-01');

-- ---------------------------------------------------------------------------
-- Expense categories
-- ---------------------------------------------------------------------------
insert into expense_categories (tenant_id, code, label, is_overhead, sort_order)
select '11111111-1111-1111-1111-111111111111', c.code, c.label, c.oh, c.n
from (values
  ('fuel','Fuel',false,1),('toll','Tolls & Salik',false,2),('border','Border & customs',false,3),
  ('parking','Parking',false,4),('fine','Traffic fines',false,5),('repair','Repairs',false,6),
  ('perdiem','Driver per-diem',false,7),('loading','Loading & labour',false,8),
  ('office','Office & admin',true,9),('salary','Salaries',true,10),('insurance','Insurance',true,11)
) as c(code,label,oh,n);

-- The chart of accounts must exist before anything tries to post to it, and it
-- maps each expense category onto the account that category belongs in.
select seed_chart_of_accounts('11111111-1111-1111-1111-111111111111');
select seed_chart_of_accounts('22222222-2222-2222-2222-222222222222');

-- ---------------------------------------------------------------------------
-- Vehicles
-- ---------------------------------------------------------------------------
insert into vehicles (id, tenant_id, code, plate, kind, make, model, year, axle_config,
                      capacity_tons, ownership, purchase_cost, purchase_date,
                      monthly_depreciation, monthly_insurance, odometer, tank_litres,
                      baseline_l_per_100km, status,
                      company_vehicle_id, asset_id, vin, engine_no, fuel,
                      equipment_type, tag, gvw_kg)
values
 ('c0000000-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','TRK-01','DXB 41582','truck','Volvo','FH16',2021,'6x4',40,'owned',385000,'2021-06-12',4200,1100,284350,600,34.5,'available','CV-1001','AST-TRK-01','YV2RT40A8MB889231','D16G-884211','diesel','Flat','Heavy Fleet',44000),
 ('c0000000-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111','TRK-02','DXB 22947','truck','Mercedes','Actros 2545',2020,'6x4',40,'financed',352000,'2020-09-03',3900,1050,412880,580,36.2,'available','CV-1002','AST-TRK-02','WDB9634031L774920','OM471-229471','diesel','Flat','Heavy Fleet',44000),
 ('c0000000-0000-0000-0000-000000000003','11111111-1111-1111-1111-111111111111','TRK-03','SHJ 58310','truck','MAN','TGS 33.400',2022,'6x4',35,'owned',298000,'2022-02-18',3300,980,167420,520,33.1,'available','CV-1003','AST-TRK-03','WMA33XZZ4NM667201','D2676-583102','diesel','Lowbed','Heavy Fleet',41000),
 ('c0000000-0000-0000-0000-000000000004','11111111-1111-1111-1111-111111111111','TRK-04','DXB 77104','truck','Scania','R500',2019,'6x4',40,'owned',310000,'2019-11-25',2800,1150,538900,600,38.8,'workshop','CV-1004','AST-TRK-04','YS2R4X20005449137','DC13-771043','diesel','Tanker','Heavy Fleet',44000),
 ('c0000000-0000-0000-0000-000000000005','11111111-1111-1111-1111-111111111111','TRK-05','AUH 19263','truck','Volvo','FM450',2023,'4x2',25,'leased',0,'2023-04-01',5100,1200,86300,450,29.4,'available','CV-1005','AST-TRK-05','YV2XT70C3PA192630','D11K-192631','diesel','Hiab','Heavy Fleet',26000),
 ('c0000000-0000-0000-0000-000000000006','11111111-1111-1111-1111-111111111111','TRK-06','DXB 30518','truck','Isuzu','Giga',2021,'6x4',30,'owned',265000,'2021-08-30',2900,900,221470,500,31.7,'available','CV-1006','AST-TRK-06','JAANPR75L17305188','6UZ1-305181','diesel','Flat','Heavy Fleet',33000),
 ('c0000000-0000-0000-0000-000000000007','11111111-1111-1111-1111-111111111111','TRL-01','DXB T4471','trailer','Hyundai','Flatbed 40ft',2020,null,40,'owned',78000,'2020-07-14',650,220,0,null,null,'available','CV-2001','AST-TRL-01',null,null,'diesel','Flat','Trailers',40000),
 ('c0000000-0000-0000-0000-000000000008','11111111-1111-1111-1111-111111111111','TRL-02','DXB T5522','trailer','CIMC','Curtainside 40ft',2022,null,38,'owned',84000,'2022-05-20',700,240,0,null,null,'available','CV-2002','AST-TRL-02',null,null,'diesel','Curtainside','Trailers',38000);

-- ---------------------------------------------------------------------------
-- Drivers
-- ---------------------------------------------------------------------------
insert into drivers (id, tenant_id, profile_id, code, full_name, phone, nationality,
                     licence_no, licence_classes, join_date, sponsor_entity, status, language,
                     base_salary, per_trip_rate, per_km_rate, per_diem, float_balance, default_vehicle_id)
values
 ('d0000000-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','a0000000-0000-0000-0000-000000000005','DRV-01','Balwinder Singh','+971501234567','Indian','DL-884213','Heavy 4','2021-07-01','Al Falah Transport LLC','active','pa',3200,120,0.35,80,0,'c0000000-0000-0000-0000-000000000001'),
 ('d0000000-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111','a0000000-0000-0000-0000-000000000006','DRV-02','Mohammed Aslam','+971502345678','Pakistani','DL-771902','Heavy 4','2020-11-15','Al Falah Transport LLC','active','ur',3400,120,0.35,80,0,'c0000000-0000-0000-0000-000000000002'),
 ('d0000000-0000-0000-0000-000000000003','11111111-1111-1111-1111-111111111111',null,'DRV-03','Rajesh Kumar','+971503456789','Indian','DL-665280','Heavy 4','2022-01-20','Al Falah Transport LLC','active','hi',3100,110,0.32,80,0,'c0000000-0000-0000-0000-000000000003'),
 ('d0000000-0000-0000-0000-000000000004','11111111-1111-1111-1111-111111111111',null,'DRV-04','Abdul Rahman','+971504567890','Bangladeshi','DL-449137','Heavy 3','2021-04-10','Al Falah Transport LLC','active','bn',3000,110,0.32,80,0,'c0000000-0000-0000-0000-000000000006'),
 ('d0000000-0000-0000-0000-000000000005','11111111-1111-1111-1111-111111111111',null,'DRV-05','Gurpreet Sandhu','+971505678901','Indian','DL-902344','Heavy 4','2023-02-05','Al Falah Transport LLC','on_leave','pa',3300,120,0.35,80,0,'c0000000-0000-0000-0000-000000000005'),
 ('d0000000-0000-0000-0000-000000000006','11111111-1111-1111-1111-111111111111',null,'DRV-06','Salim Ahmed','+971506789012','Pakistani','DL-318776','Heavy 4','2022-09-12','Al Falah Transport LLC','active','ur',3150,115,0.33,80,0,'c0000000-0000-0000-0000-000000000004');

-- ---------------------------------------------------------------------------
-- Customers and rate cards
-- ---------------------------------------------------------------------------
insert into customers (id, tenant_id, code, name, tax_number, email, phone, address,
                       payment_terms_days, credit_limit, free_hours, detention_rate)
values
 ('e0000000-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','CUS-01','Emirates Building Materials','100556677800003','ops@ebm.ae','+97143334455','Jebel Ali Industrial 1, Dubai',30,250000,2,150),
 ('e0000000-0000-0000-0000-000000000002','11111111-1111-1111-1111-111111111111','CUS-02','Gulf Steel Industries','100889900100003','logistics@gulfsteel.ae','+97165556677','Hamriyah Free Zone, Sharjah',45,400000,3,180),
 ('e0000000-0000-0000-0000-000000000003','11111111-1111-1111-1111-111111111111','CUS-03','Al Noor Foodstuff','100223344500003','dispatch@alnoor.ae','+97142228899','Al Quoz 3, Dubai',30,120000,2,120),
 ('e0000000-0000-0000-0000-000000000004','11111111-1111-1111-1111-111111111111','CUS-04','Desert Rock Aggregates','100667788900003','transport@desertrock.ae','+97137774411','Al Ain Industrial, Abu Dhabi',60,300000,4,140),
 ('e0000000-0000-0000-0000-000000000005','11111111-1111-1111-1111-111111111111','CUS-05','Marina Retail Group','100445566700003','supply@marinaretail.ae','+97144445566','Dubai Investment Park',30,180000,2,160),
 ('e0000000-0000-0000-0000-000000000006','11111111-1111-1111-1111-111111111111','CUS-06','Oman Trading Co','—','freight@omantrading.om','+96824556677','Sohar Port, Oman',45,220000,4,200);

insert into rate_cards (tenant_id, customer_id, origin, destination, basis, rate, min_charge)
values
 ('11111111-1111-1111-1111-111111111111','e0000000-0000-0000-0000-000000000001','Jebel Ali','Abu Dhabi','per_trip',1850,1850),
 ('11111111-1111-1111-1111-111111111111','e0000000-0000-0000-0000-000000000001','Jebel Ali','Al Ain','per_trip',2200,2200),
 ('11111111-1111-1111-1111-111111111111','e0000000-0000-0000-0000-000000000002','Hamriyah','Jebel Ali','per_trip',1450,1450),
 ('11111111-1111-1111-1111-111111111111','e0000000-0000-0000-0000-000000000002','Hamriyah','Abu Dhabi','per_trip',2050,2050),
 ('11111111-1111-1111-1111-111111111111','e0000000-0000-0000-0000-000000000003','Al Quoz','Sharjah','per_trip',780,780),
 ('11111111-1111-1111-1111-111111111111','e0000000-0000-0000-0000-000000000004','Al Ain','Dubai','per_trip',1950,1950),
 ('11111111-1111-1111-1111-111111111111','e0000000-0000-0000-0000-000000000005','DIP','Fujairah','per_trip',2400,2400),
 ('11111111-1111-1111-1111-111111111111','e0000000-0000-0000-0000-000000000006','Jebel Ali','Sohar','per_trip',4800,4800);

-- ---------------------------------------------------------------------------
-- Documents — a realistic spread, including things about to lapse
-- ---------------------------------------------------------------------------
insert into documents (tenant_id, owner_kind, driver_id, doc_type, number, issued_on, expires_on, issuing_authority)
values
 ('11111111-1111-1111-1111-111111111111','driver','d0000000-0000-0000-0000-000000000001','Residence Visa','784-1988-2234567-1','2024-08-01','2026-10-12','GDRFA Dubai'),
 ('11111111-1111-1111-1111-111111111111','driver','d0000000-0000-0000-0000-000000000001','Driving Licence','DL-884213','2021-06-20','2027-06-20','RTA'),
 ('11111111-1111-1111-1111-111111111111','driver','d0000000-0000-0000-0000-000000000002','Residence Visa','784-1985-9987654-3','2024-03-15','2026-10-03','GDRFA Dubai'),
 ('11111111-1111-1111-1111-111111111111','driver','d0000000-0000-0000-0000-000000000002','Passport','AZ4471882','2019-02-11','2029-02-11','Govt of Pakistan'),
 ('11111111-1111-1111-1111-111111111111','driver','d0000000-0000-0000-0000-000000000003','Residence Visa','784-1990-1122334-5','2024-01-20','2026-11-18','GDRFA Dubai'),
 ('11111111-1111-1111-1111-111111111111','driver','d0000000-0000-0000-0000-000000000004','Residence Visa','784-1992-5566778-9','2023-09-05','2026-09-20','GDRFA Dubai'),
 ('11111111-1111-1111-1111-111111111111','driver','d0000000-0000-0000-0000-000000000004','Medical Fitness','MED-773214','2024-09-05','2026-09-15','DHA'),
 ('11111111-1111-1111-1111-111111111111','driver','d0000000-0000-0000-0000-000000000006','Residence Visa','784-1987-3344556-7','2024-06-11','2027-06-11','GDRFA Dubai');

insert into documents (tenant_id, owner_kind, vehicle_id, doc_type, number, issued_on, expires_on, issuing_authority)
values
 ('11111111-1111-1111-1111-111111111111','vehicle','c0000000-0000-0000-0000-000000000001','Vehicle Registration','MLK-41582','2025-06-12','2026-11-05','RTA'),
 ('11111111-1111-1111-1111-111111111111','vehicle','c0000000-0000-0000-0000-000000000001','Insurance','POL-88231774','2025-06-12','2026-10-08','Oman Insurance'),
 ('11111111-1111-1111-1111-111111111111','vehicle','c0000000-0000-0000-0000-000000000002','Vehicle Registration','MLK-22947','2025-09-03','2026-09-28','RTA'),
 ('11111111-1111-1111-1111-111111111111','vehicle','c0000000-0000-0000-0000-000000000002','Insurance','POL-77190255','2025-09-03','2026-09-30','AXA Gulf'),
 ('11111111-1111-1111-1111-111111111111','vehicle','c0000000-0000-0000-0000-000000000003','Vehicle Registration','MLK-58310','2025-02-18','2027-02-18','Sharjah Police'),
 ('11111111-1111-1111-1111-111111111111','vehicle','c0000000-0000-0000-0000-000000000004','Insurance','POL-44913701','2024-11-25','2026-09-22','Oman Insurance'),
 ('11111111-1111-1111-1111-111111111111','vehicle','c0000000-0000-0000-0000-000000000005','Vehicle Registration','MLK-19263','2025-04-01','2027-04-01','Abu Dhabi Police'),
 ('11111111-1111-1111-1111-111111111111','vehicle','c0000000-0000-0000-0000-000000000006','Insurance','POL-30518992','2025-08-30','2026-12-14','AXA Gulf');

-- The rest of the compliance pack. A Gulf fleet cannot enter a port or an oil
-- field on registration and insurance alone, and the gaps below are the point:
-- TRK-04 is a tanker sitting in the workshop with a lapsed valve certificate,
-- and no trailer has a CICPA pass because trailers do not get one.
insert into documents (tenant_id, owner_kind, vehicle_id, doc_type, number, issued_on, expires_on, issuing_authority)
select '11111111-1111-1111-1111-111111111111', 'vehicle', v.id, d.doc_type,
       d.prefix || '-' || right(v.code, 2) || lpad((random()*8999+1000)::int::text, 4, '0'),
       d.issued, d.expires, d.authority
from vehicles v
cross join (values
  ('Periodic Inspection','INSP', current_date - 300, current_date + 65,  'RTA Tasjeel'),
  ('CICPA Pass',         'CIC',  current_date - 240, current_date + 120, 'Critical Infrastructure Authority'),
  ('Gate Pass',          'GP',   current_date - 180, current_date + 25,  'Jebel Ali Port'),
  ('IVMS Certificate',   'IVMS', current_date - 340, current_date + 20,  'Approved IVMS Vendor')
) as d(doc_type, prefix, issued, expires, authority)
where v.tenant_id = '11111111-1111-1111-1111-111111111111'
  and v.kind = 'truck'
  -- a lowbed does not carry an IVMS unit on this fleet's contracts
  and not (d.doc_type = 'IVMS Certificate' and v.equipment_type = 'Lowbed');

-- Oil-and-gas site papers: only the tanker and the flatbeds that run to Ruwais
insert into documents (tenant_id, owner_kind, vehicle_id, doc_type, number, issued_on, expires_on, issuing_authority)
values
 ('11111111-1111-1111-1111-111111111111','vehicle','c0000000-0000-0000-0000-000000000004','Spark Arrestor Certificate','SPK-441370','2025-03-10','2026-09-20','ADNOC Approved Workshop'),
 ('11111111-1111-1111-1111-111111111111','vehicle','c0000000-0000-0000-0000-000000000004','Valve Certificate','VLV-441371','2024-09-01','2026-09-01','Third Party Inspection LLC'),
 ('11111111-1111-1111-1111-111111111111','vehicle','c0000000-0000-0000-0000-000000000004','Third Party Certification','TPC-441372','2025-01-15','2027-01-15','TUV Middle East'),
 ('11111111-1111-1111-1111-111111111111','vehicle','c0000000-0000-0000-0000-000000000001','Spark Arrestor Certificate','SPK-889231','2025-05-02','2027-05-02','ADNOC Approved Workshop'),
 ('11111111-1111-1111-1111-111111111111','vehicle','c0000000-0000-0000-0000-000000000001','Safety Contract','SFC-889232','2025-01-01','2026-12-31','Al Falah Transport LLC'),
 ('11111111-1111-1111-1111-111111111111','vehicle','c0000000-0000-0000-0000-000000000001','Third Party Certification','TPC-889233','2025-04-18','2027-04-18','TUV Middle East'),
 ('11111111-1111-1111-1111-111111111111','vehicle','c0000000-0000-0000-0000-000000000002','Safety Contract','SFC-229471','2025-01-01','2026-12-31','Al Falah Transport LLC'),
 ('11111111-1111-1111-1111-111111111111','vehicle','c0000000-0000-0000-0000-000000000002','ZII Permit','ZII-229472','2025-07-20','2026-10-05','Zones Corp'),
 ('11111111-1111-1111-1111-111111111111','vehicle','c0000000-0000-0000-0000-000000000003','Vehicle Registration','MLK-58310-R','2027-02-18','2029-02-18','Sharjah Police'),
 ('11111111-1111-1111-1111-111111111111','vehicle','c0000000-0000-0000-0000-000000000003','Insurance','POL-58310442','2025-02-18','2027-02-18','Oman Insurance'),
 ('11111111-1111-1111-1111-111111111111','vehicle','c0000000-0000-0000-0000-000000000004','Vehicle Registration','MLK-77104','2024-11-25','2026-09-14','RTA'),
 ('11111111-1111-1111-1111-111111111111','vehicle','c0000000-0000-0000-0000-000000000005','Insurance','POL-19263880','2025-04-01','2026-11-30','AXA Gulf'),
 ('11111111-1111-1111-1111-111111111111','vehicle','c0000000-0000-0000-0000-000000000006','Vehicle Registration','MLK-30518','2025-08-30','2027-08-30','RTA'),
 ('11111111-1111-1111-1111-111111111111','vehicle','c0000000-0000-0000-0000-000000000007','Vehicle Registration','TRL-44710','2025-07-14','2027-07-14','RTA'),
 ('11111111-1111-1111-1111-111111111111','vehicle','c0000000-0000-0000-0000-000000000007','Insurance','POL-44710255','2025-07-14','2026-10-21','Oman Insurance'),
 ('11111111-1111-1111-1111-111111111111','vehicle','c0000000-0000-0000-0000-000000000008','Vehicle Registration','TRL-55220','2025-05-20','2027-05-20','RTA');

-- ---------------------------------------------------------------------------
-- Service schedules
-- ---------------------------------------------------------------------------
insert into service_schedules (tenant_id, vehicle_id, label, every_km, every_months, last_done_km, last_done_on)
select '11111111-1111-1111-1111-111111111111', v.id, 'Major service', 15000, 6,
       v.odometer - (random()*14000)::numeric(12,1), current_date - (random()*150)::int
from vehicles v where v.kind = 'truck';

-- ---------------------------------------------------------------------------
-- Ninety days of trading. Triggers are deliberately left enabled through this
-- section so the fuel scoring, float balances and audit trail are all real.
-- ---------------------------------------------------------------------------
do $$
declare
  v_ten uuid := '11111111-1111-1111-1111-111111111111';
  routes text[][] := array[
    ['e0000000-0000-0000-0000-000000000001','Jebel Ali','Abu Dhabi','1850','168','Cement bags'],
    ['e0000000-0000-0000-0000-000000000001','Jebel Ali','Al Ain','2200','204','Steel rebar'],
    ['e0000000-0000-0000-0000-000000000002','Hamriyah','Jebel Ali','1450','92','Steel coils'],
    ['e0000000-0000-0000-0000-000000000002','Hamriyah','Abu Dhabi','2050','188','Steel plate'],
    ['e0000000-0000-0000-0000-000000000003','Al Quoz','Sharjah','780','41','Dry foodstuff'],
    ['e0000000-0000-0000-0000-000000000004','Al Ain','Dubai','1950','162','Aggregate'],
    ['e0000000-0000-0000-0000-000000000005','DIP','Fujairah','2400','215','Retail palletised'],
    ['e0000000-0000-0000-0000-000000000006','Jebel Ali','Sohar','4800','412','Containerised']
  ];
  trucks uuid[] := array[
    'c0000000-0000-0000-0000-000000000001','c0000000-0000-0000-0000-000000000002',
    'c0000000-0000-0000-0000-000000000003','c0000000-0000-0000-0000-000000000005',
    'c0000000-0000-0000-0000-000000000006'];
  drvs uuid[] := array[
    'd0000000-0000-0000-0000-000000000001','d0000000-0000-0000-0000-000000000002',
    'd0000000-0000-0000-0000-000000000003','d0000000-0000-0000-0000-000000000004',
    'd0000000-0000-0000-0000-000000000006'];
  i int; ri int; v_trip uuid; v_day date; v_base timestamptz;
  v_veh uuid; v_drv uuid; v_km numeric; v_rate numeric; v_agreed numeric;
  v_state trip_state; v_load timestamptz; v_loaded timestamptz;
  v_unload timestamptz; v_deliv timestamptz; v_odo numeric; v_idx int;
  v_cat uuid; v_fuelcat uuid; v_tollcat uuid; v_pdcat uuid; v_baseline numeric;
  odos numeric[] := array[268000, 396000, 152000, 71000, 206000];
begin
  select id into v_fuelcat from expense_categories where tenant_id = v_ten and code = 'fuel';
  select id into v_tollcat from expense_categories where tenant_id = v_ten and code = 'toll';
  select id into v_pdcat   from expense_categories where tenant_id = v_ten and code = 'perdiem';

  for i in 1..64 loop
    ri     := 1 + (i % 8);
    v_idx  := 1 + (i % 5);
    v_veh  := trucks[v_idx];
    v_drv  := drvs[v_idx];
    v_day  := current_date - ((64 - i) * 1.4)::int;
    v_base := v_day + time '06:30' + (random() * interval '3 hours');
    v_km   := routes[ri][5]::numeric * (0.96 + random() * 0.1);
    v_rate := routes[ri][4]::numeric;
    -- roughly one trip in seven is quietly billed under the agreed rate
    v_agreed := case when i % 7 = 0 then v_rate * 0.9 else v_rate end;

    -- waiting windows; some customers keep trucks standing far too long
    v_load   := v_base + interval '2 hours';
    v_loaded := v_load + (case when i % 5 = 0 then interval '5 hours' else interval '1 hour' end)
                       + (random() * interval '40 minutes');
    v_unload := v_loaded + (v_km / 58.0) * interval '1 hour';
    v_deliv  := v_unload + (case when i % 6 = 0 then interval '4 hours' else interval '50 minutes' end)
                         + (random() * interval '30 minutes');

    v_state := case
      when i <= 52 then 'paid'
      when i <= 57 then 'invoiced'
      when i <= 59 then 'verified'
      when i = 60  then 'pod_uploaded'
      when i = 61  then 'in_transit'
      when i = 62  then 'at_loading'
      when i = 63  then 'accepted'
      else 'assigned' end;

    -- running odometer for this truck; the fuel scorer reads the gap between
    -- consecutive fills, so it has to advance by the real trip distance
    v_odo := odos[v_idx];
    odos[v_idx] := v_odo + v_km;

    insert into trips (
      tenant_id, trip_no, customer_id, vehicle_id, driver_id, state,
      origin, destination, distance_km, cargo_type, weight_tons,
      currency, planned_for,
      assigned_at, accepted_at, at_loading_at, loaded_at, at_unloading_at, delivered_at,
      pod_at, verified_at, odo_start, odo_end, empty_km, pod_path, created_by
    ) values (
      v_ten, 'TR-' || to_char(v_day,'YYMM') || '-' || lpad(i::text,4,'0'),
      routes[ri][1]::uuid, v_veh, v_drv, v_state,
      routes[ri][2], routes[ri][3], round(v_km,1), routes[ri][6], round((18 + random()*14)::numeric, 2),
      'AED', v_day,
      v_base - interval '14 hours',
      case when v_state in ('assigned') then null else v_base - interval '12 hours' end,
      case when v_state in ('assigned','accepted') then null else v_load end,
      case when v_state in ('assigned','accepted','at_loading') then null else v_loaded end,
      case when v_state in ('assigned','accepted','at_loading','in_transit') then null else v_unload end,
      case when v_state in ('assigned','accepted','at_loading','in_transit','at_unloading') then null else v_deliv end,
      case when v_state in ('pod_uploaded','verified','invoiced','paid') then v_deliv + interval '25 minutes' else null end,
      case when v_state in ('verified','invoiced','paid') then v_deliv + interval '1 day' else null end,
      round(v_odo,1),
      case when v_state in ('assigned','accepted','at_loading','in_transit') then null else round(v_odo + v_km, 1) end,
      round((random()*40)::numeric,1),
      case when v_state in ('pod_uploaded','verified','invoiced','paid')
           then 'pod/' || i || '.jpg' else null end,
      'a0000000-0000-0000-0000-000000000003'
    ) returning id into v_trip;

    update trip_commercials set agreed_rate = round(v_agreed, 2), card_rate = v_rate
    where trip_id = v_trip;

    -- detention, computed the same way the live state machine computes it
    update trips tp set
      detention_hours = greatest(
        extract(epoch from (coalesce(tp.loaded_at,tp.at_loading_at) - tp.at_loading_at))/3600.0
      + extract(epoch from (coalesce(tp.delivered_at,tp.at_unloading_at) - tp.at_unloading_at))/3600.0
      - coalesce(c.free_hours, 2), 0)
    from customers c
    where tp.id = v_trip and c.id = tp.customer_id and tp.at_loading_at is not null;

    update trip_commercials k set
      detention_charge = round(tp.detention_hours * coalesce(c.detention_rate, 0), 2)
    from trips tp
    join customers c on c.id = tp.customer_id
    where k.trip_id = v_trip and tp.id = v_trip and tp.at_loading_at is not null;

    -- trip events
    insert into trip_events (tenant_id, trip_id, from_state, to_state, at, actor_name)
    select v_ten, v_trip, s.prev, s.st, s.ts, s.who
    from (values
      (null::trip_state,'created'::trip_state, v_base - interval '16 hours','Priya Nair'),
      ('created','assigned', v_base - interval '14 hours','Priya Nair'),
      ('assigned','accepted', v_base - interval '12 hours','Driver'),
      ('accepted','at_loading', v_load,'Driver'),
      ('at_loading','loaded', v_loaded,'Driver'),
      ('loaded','in_transit', v_loaded + interval '15 minutes','Driver'),
      ('in_transit','at_unloading', v_unload,'Driver'),
      ('at_unloading','delivered', v_deliv,'Driver'),
      ('delivered','pod_uploaded', v_deliv + interval '25 minutes','Driver'),
      ('pod_uploaded','verified', v_deliv + interval '1 day','Priya Nair')
    ) as s(prev,st,ts,who)
    where array_position(
      array['created','assigned','accepted','at_loading','loaded','in_transit',
            'at_unloading','delivered','pod_uploaded','verified']::trip_state[], s.st)
      <= array_position(
      array['created','assigned','accepted','at_loading','loaded','in_transit',
            'at_unloading','delivered','pod_uploaded','verified']::trip_state[],
      least(v_state, 'verified'::trip_state));

    -- Fuel on every trip, sized from that vehicle's own baseline with a little
    -- natural scatter. Three fills are deliberately wrong by ~50% so the
    -- anomaly detector has something real to catch.
    if v_state not in ('assigned','accepted') then
      select baseline_l_per_100km into v_baseline from vehicles where id = v_veh;
      insert into fuel_logs (tenant_id, vehicle_id, driver_id, trip_id, filled_at,
                             litres, unit_price, odometer, station, receipt_path)
      -- logged at the END of the run: the litres in this fill cover the distance
      -- between this reading and the previous one, which is what the scorer divides by
      values (v_ten, v_veh, v_drv, v_trip, v_deliv + interval '40 minutes',
              round((v_km * v_baseline / 100.0
                     * (case when i in (18, 34, 50) then 1.52 else 0.97 + random() * 0.06 end))::numeric, 1),
              2.88, round(v_odo + v_km, 1),
              (array['ENOC Jebel Ali','ADNOC Al Ain Rd','EPPCO Sharjah','ENOC E311'])[1 + (i % 4)],
              case when i % 9 = 0 then null else 'receipts/fuel-' || i || '.jpg' end);
    end if;

    -- tolls and per-diem
    insert into expenses (tenant_id, category_id, trip_id, vehicle_id, driver_id, spent_on,
                          description, amount, method, status, receipt_path,
                          approved_by, approved_at, submitted_by)
    values
      (v_ten, v_tollcat, v_trip, v_veh, v_drv, v_day, 'Salik / road tolls',
       round((18 + random()*22)::numeric, 2), 'cash_float', 'approved',
       'receipts/toll-' || i || '.jpg',
       'a0000000-0000-0000-0000-000000000003', v_deliv, 'a0000000-0000-0000-0000-000000000005'),
      (v_ten, v_pdcat, v_trip, v_veh, v_drv, v_day, 'Driver per-diem',
       80, 'cash_float', 'approved', null,
       'a0000000-0000-0000-0000-000000000003', v_deliv, 'a0000000-0000-0000-0000-000000000003');

    -- the occasional unreceipted cash item, which is exactly what partners argue about
    if i % 11 = 0 then
      insert into expenses (tenant_id, category_id, trip_id, vehicle_id, driver_id, spent_on,
                            description, amount, method, status, submitted_by)
      values (v_ten, (select id from expense_categories where tenant_id=v_ten and code='repair'),
              v_trip, v_veh, v_drv, v_day, 'Roadside tyre repair — cash, no receipt',
              round((280 + random()*420)::numeric, 2), 'cash_float', 'submitted',
              'a0000000-0000-0000-0000-000000000002');
    end if;
  end loop;

  for i in 1..5 loop
    update vehicles set odometer = round(odos[i], 1) where id = trucks[i];
  end loop;

  -- Trips were inserted directly rather than through advance_trip(), so bring
  -- vehicle status back in line with whatever is actually out on the road.
  update vehicles v set status = 'on_trip'
  where v.tenant_id = v_ten and v.status = 'available'
    and exists (
      select 1 from trips t
      where t.vehicle_id = v.id and t.deleted_at is null
        and t.state in ('assigned','accepted','at_loading','loaded','in_transit','at_unloading')
    );
end $$;

-- ---------------------------------------------------------------------------
-- Overheads. Without these the P&L reads like a 70% margin business, which
-- road freight emphatically is not.
-- ---------------------------------------------------------------------------
do $$
declare
  v_ten uuid := '11111111-1111-1111-1111-111111111111';
  m int; d date;
begin
  for m in 0..3 loop
    d := (date_trunc('month', current_date) - (m || ' months')::interval)::date
         + interval '27 days';
    if d > current_date then d := current_date; end if;

    insert into expenses (tenant_id, category_id, spent_on, description, amount,
                          method, status, receipt_path, approved_by, approved_at, submitted_by)
    values
      (v_ten, (select id from expense_categories where tenant_id=v_ten and code='salary'),
       d, 'Driver salaries', 19150, 'bank', 'approved', 'receipts/wps.pdf',
       'a0000000-0000-0000-0000-000000000001', d, 'a0000000-0000-0000-0000-000000000004'),
      (v_ten, (select id from expense_categories where tenant_id=v_ten and code='salary'),
       d, 'Office salaries', 9000, 'bank', 'approved', 'receipts/wps.pdf',
       'a0000000-0000-0000-0000-000000000001', d, 'a0000000-0000-0000-0000-000000000004'),
      (v_ten, (select id from expense_categories where tenant_id=v_ten and code='office'),
       d, 'Office rent, utilities and telephone', 4500, 'bank', 'approved', 'receipts/rent.pdf',
       'a0000000-0000-0000-0000-000000000001', d, 'a0000000-0000-0000-0000-000000000004'),
      (v_ten, (select id from expense_categories where tenant_id=v_ten and code='insurance'),
       d, 'Fleet insurance instalment', 5640, 'bank', 'approved', 'receipts/ins.pdf',
       'a0000000-0000-0000-0000-000000000001', d, 'a0000000-0000-0000-0000-000000000004'),
      (v_ten, (select id from expense_categories where tenant_id=v_ten and code='repair'),
       d, 'Workshop account — parts and labour', round((1500 + random()*1200)::numeric,2),
       'credit', 'approved', 'receipts/workshop.pdf',
       'a0000000-0000-0000-0000-000000000001', d, 'a0000000-0000-0000-0000-000000000004');
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Driver cash float — advances out, spending reconciled against them
-- ---------------------------------------------------------------------------
do $$
declare v_ten uuid := '11111111-1111-1111-1111-111111111111'; d record; m int;
begin
  for d in select id from drivers where tenant_id = v_ten and status = 'active' loop
    for m in 0..2 loop
      insert into driver_float (tenant_id, driver_id, kind, amount, occurred_on, note)
      values (v_ten, d.id, 'advance', 2000, date_trunc('month', current_date)::date - (m * 30),
              'Monthly cash float');
    end loop;
  end loop;

  -- approved cash spending draws the float back down
  insert into driver_float (tenant_id, driver_id, kind, amount, expense_id, trip_id, occurred_on, note)
  select v_ten, e.driver_id, 'expense', e.amount, e.id, e.trip_id, e.spent_on, e.description
  from expenses e
  where e.tenant_id = v_ten and e.method = 'cash_float' and e.status = 'approved'
    and e.driver_id is not null and e.spent_on >= current_date - 60;
end $$;

-- ---------------------------------------------------------------------------
-- Invoices, one per completed trip, with payment against the older ones
-- ---------------------------------------------------------------------------
do $$
declare
  v_ten uuid := '11111111-1111-1111-1111-111111111111';
  tr record; v_inv uuid; n int := 0; v_sub numeric; v_tax numeric;
begin
  for tr in
    select t.*, k.agreed_rate, k.detention_charge, k.other_charges
    from trips t
    join trip_commercials k on k.trip_id = t.id
    where t.tenant_id = v_ten and t.state in ('invoiced','paid')
    order by t.planned_for
  loop
    n := n + 1;
    v_sub := tr.agreed_rate + tr.detention_charge + tr.other_charges;
    v_tax := round(v_sub * 0.05, 2);

    insert into invoices (tenant_id, invoice_no, customer_id, issued_on, due_on,
                          currency, subtotal, tax_rate, tax_amount, total, status, sent_at)
    values (v_ten, 'INV-' || to_char(tr.planned_for,'YYMM') || '-' || lpad(n::text,4,'0'),
            tr.customer_id, tr.planned_for + 1,
            tr.planned_for + 1 + (select payment_terms_days from customers where id = tr.customer_id),
            'AED', v_sub, 5.00, v_tax, v_sub + v_tax,
            'draft', tr.planned_for + 1)
    returning id into v_inv;

    insert into invoice_lines (tenant_id, invoice_id, trip_id, description, quantity, unit_price, amount)
    values (v_ten, v_inv, tr.id,
            tr.trip_no || ' · ' || tr.origin || ' → ' || tr.destination, 1, tr.agreed_rate, tr.agreed_rate);

    if tr.detention_charge > 0 then
      insert into invoice_lines (tenant_id, invoice_id, trip_id, description, quantity, unit_price, amount, sort_order)
      values (v_ten, v_inv, tr.id,
              'Detention · ' || to_char(tr.detention_hours,'FM990.0') || ' hrs beyond free time',
              1, tr.detention_charge, tr.detention_charge, 1);
    end if;

    -- now that lines and PODs exist, the POD gate will allow this
    update invoices set status = 'sent' where id = v_inv;

    if tr.state = 'paid' then
      insert into payments (tenant_id, invoice_id, received_on, amount, method, reference)
      values (v_ten, v_inv,
              tr.planned_for + 1 + (select payment_terms_days from customers where id = tr.customer_id) - (random()*6)::int,
              v_sub + v_tax, 'bank', 'TT-' || lpad((floor(random()*900000)+100000)::text, 6, '0'));
    end if;
  end loop;

  -- let a handful age past their due date so the aging report has teeth
  update invoices set due_on = current_date - 18
  where tenant_id = v_ten and status = 'sent'
    and id in (select id from invoices where tenant_id = v_ten and status = 'sent' order by issued_on limit 3);
end $$;

-- ---------------------------------------------------------------------------
-- Maintenance
-- ---------------------------------------------------------------------------
insert into maintenance (tenant_id, vehicle_id, kind, status, title, workshop, in_house,
                         odometer, scheduled_for, started_at, completed_at, parts_cost, labour_cost, downtime_hours)
values
 ('11111111-1111-1111-1111-111111111111','c0000000-0000-0000-0000-000000000004','repair','in_progress','Gearbox oil leak — main seal','Al Quoz Heavy Workshop',false,538900,current_date - 2, now() - interval '2 days', null, 3400, 1800, 48),
 ('11111111-1111-1111-1111-111111111111','c0000000-0000-0000-0000-000000000001','service','completed','15,000 km major service','In-house',true,278000,current_date - 21, now() - interval '21 days', now() - interval '21 days' + interval '6 hours', 1250, 600, 6),
 ('11111111-1111-1111-1111-111111111111','c0000000-0000-0000-0000-000000000002','tyres','completed','Drive axle tyre replacement ×4','Emarat Tyres',false,410200,current_date - 34, now() - interval '34 days', now() - interval '34 days' + interval '4 hours', 5600, 400, 4),
 ('11111111-1111-1111-1111-111111111111','c0000000-0000-0000-0000-000000000006','breakdown','completed','Alternator failure on E311','Roadside + Al Quoz',false,219800,current_date - 47, now() - interval '47 days', now() - interval '46 days', 1900, 950, 26),
 ('11111111-1111-1111-1111-111111111111','c0000000-0000-0000-0000-000000000003','service','planned','15,000 km major service',null,true,167420,current_date + 9, null, null, 0, 0, 0),
 ('11111111-1111-1111-1111-111111111111','c0000000-0000-0000-0000-000000000005','inspection','planned','Annual vehicle inspection','Tasjeel',false,86300,current_date + 16, null, null, 0, 0, 0);

-- ---------------------------------------------------------------------------
-- Vendors
-- ---------------------------------------------------------------------------
insert into vendors (tenant_id, code, name, category, phone, payment_terms_days, is_carrier)
values
 ('11111111-1111-1111-1111-111111111111','VEN-01','Al Quoz Heavy Workshop','workshop','+97143336677',30,false),
 ('11111111-1111-1111-1111-111111111111','VEN-02','Emarat Tyres','tyres','+97142228844',15,false),
 ('11111111-1111-1111-1111-111111111111','VEN-03','ENOC Fleet Cards','fuel','+97144445500',30,false),
 ('11111111-1111-1111-1111-111111111111','VEN-04','Rapid Movers LLC','carrier','+97165552200',45,true),
 ('11111111-1111-1111-1111-111111111111','VEN-05','Gulf PRO Services','agent','+97143331199',7,false);

-- ---------------------------------------------------------------------------
-- Traffic fines — attribution runs on insert
-- ---------------------------------------------------------------------------
-- Timed to land inside real trip windows, so the attribution trigger has
-- something to find. A fine that matches shows the driver and the trip; one
-- that does not is left honestly unattributed.
insert into traffic_fines (tenant_id, reference, plate, occurred_at, location, offence, amount, black_points)
select '11111111-1111-1111-1111-111111111111',
       'FIN-' || lpad((floor(random()*900000)+100000)::text,6,'0'),
       v.plate,
       t.accepted_at + (t.delivered_at - t.accepted_at) / 2,
       f.loc, f.off, f.amt, f.pts
from (
  select t.*, row_number() over (order by t.planned_for desc) as rn
  from trips t
  where t.tenant_id = '11111111-1111-1111-1111-111111111111'
    and t.accepted_at is not null and t.delivered_at is not null
    and t.deleted_at is null
) t
join vehicles v on v.id = t.vehicle_id
join (values
  (1, 'E11 Sheikh Zayed Rd', 'Exceeding speed limit by 21 km/h',  700, 4),
  (3, 'E311 Emirates Rd',    'Lane discipline violation',          400, 2),
  (6, 'Al Ittihad Rd',       'Heavy vehicle in restricted lane',  1500, 6)
) as f(rn, loc, off, amt, pts) on f.rn = t.rn;

-- And one against a plate that was parked at the time, which stays unmatched
-- until somebody assigns it by hand.
insert into traffic_fines (tenant_id, reference, plate, occurred_at, location, offence, amount, black_points)
values ('11111111-1111-1111-1111-111111111111',
        'FIN-' || lpad((floor(random()*900000)+100000)::text,6,'0'),
        'DXB 77104', now() - interval '3 days', 'Al Quoz Industrial 3',
        'Parking in a prohibited area', 200, 0);

-- ---------------------------------------------------------------------------
-- Partner ledger: opening capital, historic drawings, and two closed months
-- ---------------------------------------------------------------------------
insert into partner_transactions (tenant_id, partner_id, kind, amount, occurred_on, note)
values
 ('11111111-1111-1111-1111-111111111111','b0000000-0000-0000-0000-000000000001','capital_in',450000,'2021-03-01','Opening capital — 3 trucks'),
 ('11111111-1111-1111-1111-111111111111','b0000000-0000-0000-0000-000000000002','capital_in',300000,'2021-03-01','Opening capital — cash'),
 ('11111111-1111-1111-1111-111111111111','b0000000-0000-0000-0000-000000000001','capital_in',120000,'2023-04-01','Additional capital — TRK-05 lease deposit');

do $$
declare
  v_ten uuid := '11111111-1111-1111-1111-111111111111'; m int; d date;
begin
  for m in 1..3 loop
    d := (date_trunc('month', current_date) - (m || ' months')::interval)::date;
    insert into partner_transactions (tenant_id, partner_id, kind, amount, occurred_on, note)
    values (v_ten,'b0000000-0000-0000-0000-000000000001','drawing', 12000 + (random()*4000)::int,
            (d + interval '1 month - 3 days')::date, 'Monthly drawing'),
           (v_ten,'b0000000-0000-0000-0000-000000000002','drawing', 9000 + (random()*3000)::int,
            (d + interval '1 month - 3 days')::date, 'Monthly drawing');
  end loop;
end $$;

-- One open dispute, because that is the realistic state of these businesses.
insert into entry_disputes (tenant_id, table_name, record_id, raised_name, reason, status)
select '11111111-1111-1111-1111-111111111111', 'expenses', e.id, 'Satnam Singh',
       'No receipt attached and I was not told about this at the time. Which truck was this for?',
       'open'
from expenses e
where e.tenant_id = '11111111-1111-1111-1111-111111111111'
  and e.status = 'submitted' and coalesce(e.receipt_path,'') = ''
order by e.amount desc limit 1;

-- ---------------------------------------------------------------------------
-- A second tenant with real rows, so the isolation suite has something to try
-- and fail to reach. Gulf Line Cargo is a competitor of Al Falah and the two
-- must never see a single row of each other.
-- ---------------------------------------------------------------------------
do $$
declare
  v_gulf uuid := '22222222-2222-2222-2222-222222222222';
  v_user uuid := 'a0000000-0000-0000-0000-0000000000ff';
  v_veh  uuid; v_cus uuid; v_drv uuid; v_trip uuid;
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
                          email_confirmed_at, created_at, updated_at,
                          raw_app_meta_data, raw_user_meta_data,
                          confirmation_token, recovery_token, email_change,
                          email_change_token_new, email_change_token_current,
                          phone_change, phone_change_token, reauthentication_token)
  values ('00000000-0000-0000-0000-000000000000', v_user, 'authenticated','authenticated',
          'owner@gulfline.test', crypt('waybill123', gen_salt('bf')), now(), now(), now(),
          '{"provider":"email","providers":["email"]}'::jsonb,
          '{"full_name":"Yusuf Haddad"}'::jsonb, '', '', '', '', '', '', '', '');

  insert into auth.identities (id, user_id, identity_data, provider, provider_id, created_at, updated_at)
  values (gen_random_uuid(), v_user,
          jsonb_build_object('sub', v_user::text, 'email', 'owner@gulfline.test'),
          'email', v_user::text, now(), now());

  insert into profiles (id, tenant_id, full_name, email, role)
  values (v_user, v_gulf, 'Yusuf Haddad', 'owner@gulfline.test', 'owner');

  insert into partners (tenant_id, profile_id, name, ownership_pct)
  values (v_gulf, v_user, 'Yusuf Haddad', 100);

  insert into vehicles (tenant_id, code, plate, kind, make, model, year, odometer, baseline_l_per_100km)
  values (v_gulf, 'GL-01', 'AUH 90211', 'truck', 'Hino', '700', 2022, 94000, 32.0)
  returning id into v_veh;

  insert into drivers (tenant_id, code, full_name, phone, nationality)
  values (v_gulf, 'GL-DRV-01', 'Karim Haddad', '+971509998877', 'Lebanese')
  returning id into v_drv;

  insert into customers (tenant_id, code, name, payment_terms_days)
  values (v_gulf, 'GL-CUS-01', 'Sohar Aluminium', 30)
  returning id into v_cus;

  insert into trips (tenant_id, trip_no, customer_id, vehicle_id, driver_id, state,
                     origin, destination, distance_km, planned_for)
  values (v_gulf, 'GL-TR-0001', v_cus, v_veh, v_drv, 'paid',
          'Sohar', 'Jebel Ali', 412, current_date - 5)
  returning id into v_trip;

  update trip_commercials set agreed_rate = 5100 where trip_id = v_trip;
end $$;

-- ---------------------------------------------------------------------------
-- Opening balances. Without these the balance sheet starts mid-air: the trucks
-- exist but nothing says how they were paid for.
-- ---------------------------------------------------------------------------
do $$
declare
  v_ten    uuid := '11111111-1111-1111-1111-111111111111';
  v_trucks numeric(14,2);
  v_trail  numeric(14,2);
  v_cap    numeric(14,2);
  v_bank   numeric(14,2) := 250000;
  v_fin    numeric(14,2);
begin
  select coalesce(sum(purchase_cost),0) into v_trucks
    from vehicles where tenant_id = v_ten and kind = 'truck';
  select coalesce(sum(purchase_cost),0) into v_trail
    from vehicles where tenant_id = v_ten and kind = 'trailer';
  select coalesce(sum(amount),0) into v_cap
    from partner_transactions where tenant_id = v_ten and kind = 'capital_in';

  -- whatever the partners did not fund is financed
  v_fin := v_trucks + v_trail + v_bank - v_cap;

  perform post_entry(
    v_ten, '2021-03-01'::date, 'opening_balance',
    'Opening balances at incorporation',
    jsonb_build_array(
      jsonb_build_object('code','1210','debit', v_trucks, 'memo','Motor vehicles at cost'),
      jsonb_build_object('code','1220','debit', v_trail,  'memo','Trailers at cost'),
      jsonb_build_object('code','1120','debit', v_bank,   'memo','Opening bank'),
      jsonb_build_object('code','3100','credit', v_cap,   'memo','Partner capital introduced'),
      jsonb_build_object('code','2210','credit', v_fin,   'memo','Vehicle finance outstanding')
    ),
    'OB-2021');
end $$;

-- ---------------------------------------------------------------------------
-- Supplier bills, so payables and recoverable VAT are real
-- ---------------------------------------------------------------------------
do $$
declare
  v_ten uuid := '11111111-1111-1111-1111-111111111111';
  v_bill uuid; r record; n int := 0;
begin
  for r in
    select * from (values
      ('Al Quoz Heavy Workshop','VEN-01','Gearbox main seal and oil — TRK-04','TRK-04', 5200, 12, 'approved'::bill_status,'paid'::pay_status),
      ('Emarat Tyres','VEN-02','Drive axle tyres ×4 — TRK-02','TRK-02', 5600, 34, 'approved','paid'),
      ('Al Quoz Heavy Workshop','VEN-01','Alternator and fitting — TRK-06','TRK-06', 2850, 47, 'approved','paid'),
      ('ENOC Fleet Cards','VEN-03','Fuel card statement — August','', 8940, 27, 'approved','partial'),
      ('Gulf PRO Services','VEN-05','Visa renewals ×2 and medicals','', 4300, 9, 'approved','unpaid'),
      ('Emarat Tyres','VEN-02','Steer tyres ×2 — TRK-01','TRK-01', 2400, 5, 'pending','unpaid'),
      ('Al Quoz Heavy Workshop','VEN-01','Brake overhaul — TRK-03','TRK-03', 3750, 2, 'pending','unpaid')
    ) as t(vendor, vcode, descr, veh, amount, days_ago, st, pay)
  loop
    n := n + 1;
    insert into supplier_bills (
      tenant_id, bill_no, vendor_id, vendor_ref, bill_date, due_date,
      vehicle_id, description, subtotal, tax_rate, tax_amount, total,
      status, payment_status, approved_by, approved_at)
    select v_ten,
      'BILL-' || to_char(current_date - r.days_ago, 'YYMM') || '-' || lpad(n::text,3,'0'),
      v.id, 'REF-' || lpad((floor(random()*90000)+10000)::text,5,'0'),
      (current_date - r.days_ago)::date,
      (current_date - r.days_ago + 30)::date,
      veh.id, r.descr, r.amount, 5.00,
      round(r.amount * 0.05, 2), round(r.amount * 1.05, 2),
      r.st, r.pay,
      case when r.st = 'approved'::bill_status then 'a0000000-0000-0000-0000-000000000001'::uuid end,
      case when r.st = 'approved'::bill_status then (current_date - r.days_ago + 1)::timestamptz end
    from vendors v
    left join vehicles veh on veh.code = nullif(r.veh,'') and veh.tenant_id = v_ten
    where v.tenant_id = v_ten and v.code = r.vcode
    returning id into v_bill;

    insert into bill_lines (tenant_id, bill_id, account_id, description, quantity, unit_price, amount)
    values (v_ten, v_bill,
            acct(v_ten, case
              when r.descr ilike '%tyre%' then '6110'
              when r.descr ilike '%fuel%' then '5100'
              when r.descr ilike '%visa%' then '6230'
              else '6100' end),
            r.descr, 1, r.amount, r.amount);

    if r.pay = 'paid'::pay_status then
      insert into bill_payments (tenant_id, bill_id, paid_on, amount, method, reference)
      values (v_ten, v_bill, (current_date - r.days_ago + 20)::date,
              round(r.amount * 1.05, 2), 'bank',
              'TT-' || lpad((floor(random()*900000)+100000)::text,6,'0'));
    elsif r.pay = 'partial'::pay_status then
      insert into bill_payments (tenant_id, bill_id, paid_on, amount, method, reference)
      values (v_ten, v_bill, (current_date - r.days_ago + 15)::date,
              round(r.amount * 0.5, 2), 'bank',
              'TT-' || lpad((floor(random()*900000)+100000)::text,6,'0'));
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Purchase orders
-- ---------------------------------------------------------------------------
do $$
declare
  v_ten uuid := '11111111-1111-1111-1111-111111111111';
  v_po uuid; r record; n int := 0;
begin
  for r in
    select * from (values
      ('VEN-02','Drive tyres ×6 for the quarter', 8400, 14, 'ordered'::po_status),
      ('VEN-01','Filters and lubricants — quarterly stock', 3200, 6, 'approved'),
      ('VEN-02','Steer tyres ×4', 4800, 40, 'received'),
      ('VEN-01','Brake pads and discs — TRK-03', 2750, 3, 'submitted'),
      ('VEN-03','Fuel card top-up', 15000, 20, 'received')
    ) as t(vcode, descr, amount, days_ago, st)
  loop
    n := n + 1;
    insert into purchase_orders (tenant_id, po_no, vendor_id, ordered_on, expected_on,
                                 received_on, status, subtotal, tax_amount, total, notes)
    select v_ten,
      'PO-' || to_char(current_date - r.days_ago, 'YYMM') || '-' || lpad(n::text,3,'0'),
      v.id, (current_date - r.days_ago)::date, (current_date - r.days_ago + 10)::date,
      case when r.st = 'received'::po_status then (current_date - r.days_ago + 8)::date end,
      r.st, r.amount, round(r.amount*0.05,2), round(r.amount*1.05,2), r.descr
    from vendors v where v.tenant_id = v_ten and v.code = r.vcode
    returning id into v_po;

    insert into po_lines (tenant_id, po_id, description, quantity, unit_price, amount, received_qty)
    values (v_ten, v_po, r.descr, 1, r.amount, r.amount,
            case when r.st = 'received'::po_status then 1 else 0 end);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Quotations — a pipeline with wins, losses and things still out
-- ---------------------------------------------------------------------------
do $$
declare
  v_ten uuid := '11111111-1111-1111-1111-111111111111';
  v_q uuid; r record; n int := 0;
begin
  for r in
    select * from (values
      ('CUS-01','Jebel Ali','Abu Dhabi','Cement, 30 loads over 6 weeks', 55500, 5,  'sent'::quote_status, null),
      ('CUS-02','Hamriyah','Jebel Ali','Steel coils, weekly run',        43500, 12, 'accepted', null),
      ('CUS-06','Jebel Ali','Sohar','Containerised, 12 crossings',      57600, 9,  'sent',     null),
      ('CUS-04','Al Ain','Dubai','Aggregate, 20 loads',                 39000, 26, 'rejected', 'Undercut on price'),
      ('CUS-05','DIP','Fujairah','Retail palletised, monthly',          28800, 33, 'accepted', null),
      ('CUS-03','Al Quoz','Sharjah','Dry foodstuff, trial run',          7800, 44, 'expired',  'No response'),
      ('CUS-01','Jebel Ali','Al Ain','Rebar, 15 loads',                 33000, 2,  'draft',    null)
    ) as t(ccode, org, dest, descr, amount, days_ago, st, reason)
  loop
    n := n + 1;
    insert into quotations (tenant_id, quote_no, customer_id, issued_on, valid_until,
                            origin, destination, cargo_type, status,
                            subtotal, tax_amount, total, decided_on, lost_reason, notes)
    select v_ten,
      'QT-' || to_char(current_date - r.days_ago, 'YYMM') || '-' || lpad(n::text,3,'0'),
      c.id, (current_date - r.days_ago)::date, (current_date - r.days_ago + 14)::date,
      r.org, r.dest, split_part(r.descr, ',', 1), r.st,
      r.amount, round(r.amount*0.05,2), round(r.amount*1.05,2),
      case when r.st in ('accepted'::quote_status,'rejected'::quote_status)
           then (current_date - r.days_ago + 4)::date end,
      r.reason, r.descr
    from customers c where c.tenant_id = v_ten and c.code = r.ccode
    returning id into v_q;

    insert into quotation_lines (tenant_id, quote_id, description, quantity, unit_price, amount)
    values (v_ten, v_q, r.descr, 1, r.amount, r.amount);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Close the books LAST.
--
-- This has to come after every document exists, because the period lock is
-- real: a bill or payment dated inside a closed month is refused by the
-- database, exactly as it would be in production. Closing first and then
-- trying to backfill trading data fails, which is the correct behaviour and
-- was how this was discovered.
-- ---------------------------------------------------------------------------
-- Two months closed and locked; the current month stays open for approval.
-- awaiting approval — which is the state the partners will actually log in to.
do $$
declare
  v_ten uuid := '11111111-1111-1111-1111-111111111111';
  d date; p periods; f record; r record; v_distrib numeric;
begin
  for d in
    select (date_trunc('month', current_date) - (i || ' months')::interval)::date
    from generate_series(1,2) i
  loop
    select * into f from compute_period(v_ten, extract(year from d)::int, extract(month from d)::int);

    insert into periods (tenant_id, year, month, starts_on, ends_on,
                         revenue, expenses, net_profit, unreceipted, status, closed_at)
    values (v_ten, extract(year from d)::int, extract(month from d)::int,
            d, (d + interval '1 month - 1 day')::date,
            f.revenue, f.expenses, f.net_profit, f.unreceipted, 'closed', d + interval '1 month 4 days')
    returning * into p;

    insert into period_approvals (tenant_id, period_id, partner_id, approved, approved_at)
    select v_ten, p.id, pa.id, true, d + interval '1 month 4 days'
    from partners pa where pa.tenant_id = v_ten and pa.is_active;

    v_distrib := p.net_profit - coalesce(
      (select sum(monthly_salary) from partners
        where tenant_id = v_ten and is_active and deleted_at is null), 0);
    for r in select id, ownership_pct, monthly_salary from partners where tenant_id = v_ten and is_active loop
      if r.monthly_salary > 0 then
        insert into partner_transactions (tenant_id, partner_id, period_id, kind, amount, occurred_on, note)
        values (v_ten, r.id, p.id, 'adjustment', r.monthly_salary, p.ends_on,
                'Partner salary for ' || to_char(p.ends_on,'Mon YYYY'));
      end if;
      insert into partner_transactions (tenant_id, partner_id, period_id, kind, amount, occurred_on, note)
      values (v_ten, r.id, p.id, 'profit_share', round(v_distrib * r.ownership_pct / 100.0, 2), p.ends_on,
              'Profit share for ' || to_char(p.ends_on,'Mon YYYY'));
    end loop;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- The platform operator.
--
-- Deliberately not a member of any tenant, and deliberately a different
-- password from the demo logins: this is the account that can create and
-- suspend companies, and it should not share a credential with a sales demo.
-- ---------------------------------------------------------------------------
do $$
declare v_admin uuid := 'a0000000-0000-0000-0000-00000000ad01';
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
                          email_confirmed_at, created_at, updated_at,
                          raw_app_meta_data, raw_user_meta_data,
                          confirmation_token, recovery_token, email_change,
                          email_change_token_new, email_change_token_current,
                          phone_change, phone_change_token, reauthentication_token)
  values ('00000000-0000-0000-0000-000000000000', v_admin, 'authenticated','authenticated',
          'admin@waybill.app', crypt('waybill-admin', gen_salt('bf')), now(), now(), now(),
          '{"provider":"email","providers":["email"]}'::jsonb,
          '{"full_name":"Platform Operator"}'::jsonb, '', '', '', '', '', '', '', '');

  insert into auth.identities (id, user_id, identity_data, provider, provider_id, created_at, updated_at)
  values (gen_random_uuid(), v_admin,
          jsonb_build_object('sub', v_admin::text, 'email', 'admin@waybill.app'),
          'email', v_admin::text, now(), now());

  -- No row in profiles: this account belongs to no tenant, which is the point.
  insert into platform_admins (id, full_name, email)
  values (v_admin, 'Platform Operator', 'admin@waybill.app');
end $$;
