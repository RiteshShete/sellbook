-- Delivery charge by district: the shipped pincode list, the owner's areas (RLS, validation), the quote the checkout shows,
-- and place_order pricing from the ADDRESS pincode. Everything is rolled back. Run with `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(39);

-- ---- Fixtures: shop A (flat 40, free from 500) with one product, shop B (a second owner), customer C ----------------------
insert into auth.users (id, email, email_confirmed_at) values
  ('a0000000-0000-4000-8000-000000000001', 'a@example.test', now()),
  ('b0000000-0000-4000-8000-000000000002', 'b@example.test', now()),
  ('c1000000-0000-4000-8000-000000000003', 'c1@example.test', now());
update public.subscriptions set tier = 'pro', ends_at = '2099-01-01' where owner_id in
  ('a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000002');
insert into public.shop_invites (code, created_by, expires_at) values
  ('DELAAAAAAA', 'a0000000-0000-4000-8000-000000000001', now() + interval '1 day'),
  ('DELBBBBBBB', 'a0000000-0000-4000-8000-000000000001', now() + interval '1 day');
create temp table t (k text primary key, id uuid);
create temp table ids (k text primary key, n integer);
grant all on t, ids to public;

-- the shipped list
select cmp_ok((select count(*)::int from public.pin_codes), '>=', 19000, 'the pincode list is loaded');
select cmp_ok((select count(*)::int from public.pin_districts), '>=', 700, 'the district list is loaded');
select is((select d.name from public.pin_codes c join public.pin_districts d on d.id = c.district_id where c.pincode = '411038'),
  'Pune', '411038 is in Pune');
select is((select d.state from public.pin_codes c join public.pin_districts d on d.id = c.district_id where c.pincode = '110001'),
  'Delhi', '110001 is in Delhi');
select is((select count(*)::int from public.pin_codes c left join public.pin_districts d on d.id = c.district_id where d.id is null),
  0, 'every pincode has a district');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select public.create_shop('DELAAAAAAA', 'del-a', 'Del A');
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select public.create_shop('DELBBBBBBB', 'del-b', 'Del B');
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select public.upsert_product('{"name":"Snacks","variants":[{"name":"A","price":"150"}]}'::jsonb);
reset role;
insert into t select 'vA', id from public.variants where name = 'A';
insert into ids select 'pune', district_id from public.pin_codes where pincode = '411038';
insert into ids select 'mumbai', district_id from public.pin_codes where pincode = '400001';
insert into ids select 'nonexistent', 99999;
set local role authenticated;
update public.settings set shop_address = '12 Market Road';
select public.update_shop('{"whatsapp":"9876543210","delivery_fee":40,"free_delivery_above":500,"min_order":0,"lead_time_hours":0,"delivery_mode":"both","pay_cod":true}'::jsonb);
select is((select public.set_shop_published(true) ->> 'published'), 'true', 'shop A is published');

-- ---- who can read and write ------------------------------------------------------------------------------------------
reset role;
set local role anon;
select throws_ok('select count(*) from public.pin_codes', '42501', null, 'anon cannot read the pincode table');
select throws_ok('select count(*) from public.pin_districts', '42501', null, 'anon cannot read the districts');
select throws_ok('select count(*) from public.delivery_areas', '42501', null, 'anon cannot read delivery areas');
select throws_ok($$select public.delivery_quote('del-a', '411038')$$, '42501', null, 'anon cannot ask for a quote');
select throws_ok($$select public.set_delivery_areas(true, '[]'::jsonb)$$, '42501', null, 'anon cannot set areas');
reset role;

select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$select public.register_customer('Asha Patil', '9876501234')$$, 'a customer registers');
select throws_ok('select count(*) from public.pin_codes', '42501', null, 'a signed-in user cannot read pincodes directly');
select cmp_ok((select count(*)::int from public.pin_districts), '>=', 700, 'a signed-in user can list districts');
select throws_ok($$select public.set_delivery_areas(true, '[]'::jsonb)$$, '42501', null, 'a customer cannot set delivery areas');

-- ---- the owner's list ------------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select lives_ok(format($$select public.set_delivery_areas(true, %L::jsonb)$$,
  format('[{"district_id":%s,"fee":"30","free_above":"300"},{"district_id":%s,"fee":"60"}]',
         (select n from ids where k = 'pune'), (select n from ids where k = 'mumbai'))), 'the owner saves two areas');
select is((select count(*)::int from public.delivery_areas), 2, 'the owner sees the two rows');
select throws_ok($$insert into public.delivery_areas (owner_id, district_id, fee) values ('a0000000-0000-4000-8000-000000000001', 1, 5)$$,
  '42501', null, 'no direct writes to delivery_areas');
select throws_ok(format($$select public.set_delivery_areas(true, %L::jsonb)$$,
  format('[{"district_id":%s,"fee":"30"},{"district_id":%s,"fee":"40"}]', (select n from ids where k = 'pune'), (select n from ids where k = 'pune'))),
  'SB427', null, 'the same district twice is refused');
select throws_ok(format($$select public.set_delivery_areas(true, %L::jsonb)$$,
  format('[{"district_id":%s,"fee":"30"}]', (select n from ids where k = 'nonexistent'))), 'SB427', null, 'an unknown district is refused');
select throws_ok(format($$select public.set_delivery_areas(true, %L::jsonb)$$,
  format('[{"district_id":%s,"fee":"-5"}]', (select n from ids where k = 'pune'))), 'SB427', null, 'a negative charge is refused');
select throws_ok(format($$select public.set_delivery_areas(true, %L::jsonb)$$,
  format('[{"district_id":%s,"fee":"30","owner_id":"x"}]', (select n from ids where k = 'pune'))), 'SB427', null, 'an unexpected field is refused');
select throws_ok($$select public.set_delivery_areas(false, '[]'::jsonb)$$, 'SB427', null, 'delivering nowhere is refused');
select is((select count(*)::int from public.delivery_areas), 2, 'a refused save changes nothing');

-- another shop sees none of it
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select is((select count(*)::int from public.delivery_areas), 0, 'another shop sees no rows of shop A');

-- ---- the quote and place_order -----------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select is((public.delivery_quote('del-a', '411038') ->> 'fee')::numeric, 30.00, 'quote: Pune pays 30');
select is(public.delivery_quote('del-a', '411038') ->> 'area', 'Pune', 'quote names the area');
select is((public.delivery_quote('del-a', '400001') ->> 'fee')::numeric, 60.00, 'quote: Mumbai pays 60');
select is((public.delivery_quote('del-a', '110001') ->> 'fee')::numeric, 40.00, 'quote: anywhere else pays the flat 40');
select throws_ok($$select public.delivery_quote('del-a', 'abc')$$, 'SB427', null, 'quote refuses a bad pincode');
select throws_ok($$select public.delivery_quote('nope', '411038')$$, 'SB420', null, 'quote refuses an unknown shop');

reset role;
create function public.zz_order(p_qty int, p_pin text) returns jsonb language sql as $f$
  select public.place_order(format('{"slug":"del-a","items":[{"variant_id":"%s","qty":%s}],"fulfilment":"delivery",
    "payment_method":"cod","idempotency_key":"%s","requested_for":"%s",
    "address":{"name":"Asha","phone":"9876501234","line1":"12 Market Road","city":"X","pincode":"%s"}}',
    (select id from t where k = 'vA'), p_qty, gen_random_uuid(), (now() at time zone 'Asia/Kolkata')::date, p_pin)::jsonb) -> 'breakdown'
$f$;
grant execute on function public.zz_order(int, text) to public;
set local role authenticated;
select is((public.zz_order(1, '411038') ->> 'delivery_fee')::numeric, 30.00, 'order to Pune: area charge 30');
select is((public.zz_order(2, '411038') ->> 'delivery_fee')::numeric, 0.00, 'order to Pune of 300: free from the area own threshold');
select is((public.zz_order(1, '400001') ->> 'total')::numeric, 210.00, 'order to Mumbai: 150 + 60');
select is((public.zz_order(1, '110001') ->> 'delivery_fee')::numeric, 40.00, 'order elsewhere: the flat 40');

-- "only my areas": everywhere else is refused, listed areas still work
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select lives_ok(format($$select public.set_delivery_areas(false, %L::jsonb)$$,
  format('[{"district_id":%s,"fee":"30"}]', (select n from ids where k = 'pune'))), 'the owner switches to listed areas only');
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select is((public.delivery_quote('del-a', '110001') ->> 'deliverable')::boolean, false, 'quote: not delivered elsewhere');
select throws_ok($$select public.zz_order(1, '110001')$$, 'SB433', null, 'place_order refuses a pincode outside the areas');
select is((public.zz_order(1, '411038') ->> 'delivery_fee')::numeric, 30.00, 'a listed area still orders');

select * from finish();
rollback;
