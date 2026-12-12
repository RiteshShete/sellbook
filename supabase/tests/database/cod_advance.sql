-- Pay on Delivery with an advance: the shop setting and its rules, the rounding, what place_order stores, what the customer
-- is shown, and claim / verify / reject on the advance (the order itself stays unpaid). Rolled back. `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(40);

insert into auth.users (id, email, email_confirmed_at) values
  ('a0000000-0000-4000-8000-000000000001', 'a@example.test', now()),
  ('c1000000-0000-4000-8000-000000000003', 'c1@example.test', now());
update public.subscriptions set tier = 'pro', ends_at = '2099-01-01' where owner_id = 'a0000000-0000-4000-8000-000000000001';
insert into public.shop_invites (code, created_by, expires_at)
  values ('ADVAAAAAAA', 'a0000000-0000-4000-8000-000000000001', now() + interval '1 day');
create temp table t (k text primary key, id uuid);
grant all on t to public;

-- ---- the rule itself --------------------------------------------------------------------------------------------------
select is(app_private.advance_for(100, 25), 25::numeric, 'advance: 25% of 100 is 25');
select is(app_private.advance_for(101, 25), 26::numeric, 'advance: 25% of 101 (25.25) rounds up to 26');
select is(app_private.advance_for(99, 10), 10::numeric, 'advance: 10% of 99 (9.9) rounds up to 10');
select is(app_private.advance_for(250, 0), 0::numeric, 'advance: 0% is no advance');
select is(app_private.advance_for(1, 90), 1::numeric, 'advance: never more than the total');
select is(app_private.advance_for(0, 50), 0::numeric, 'advance: nothing on an empty total');

-- ---- the shop -------------------------------------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select public.create_shop('ADVAAAAAAA', 'adv-a', 'Adv A');
select public.upsert_product('{"name":"Snacks","variants":[{"name":"A","price":"101"}]}'::jsonb);
reset role;
insert into t select 'vA', id from public.variants where name = 'A';
set local role authenticated;
update public.settings set shop_address = '12 Market Road';
select public.update_shop('{"whatsapp":"9876543210","delivery_fee":0,"min_order":0,"lead_time_hours":0,"delivery_mode":"both","pay_cod":true}'::jsonb);
select is((select public.set_shop_published(true) ->> 'published'), 'true', 'shop is published');

select throws_ok($$select public.update_shop('{"cod_advance_percent":25}'::jsonb)$$, 'SB427', null, 'no advance without a usable UPI ID');
update public.settings set upi_id = 'advshop@upi', payee_name = 'Adv Shop';
select throws_ok($$select public.update_shop('{"cod_advance_percent":91}'::jsonb)$$, 'SB427', null, 'more than 90 is refused');
select throws_ok($$select public.update_shop('{"cod_advance_percent":-5}'::jsonb)$$, 'SB427', null, 'a negative number is refused');
select throws_ok($$select public.update_shop('{"cod_advance_percent":"abc"}'::jsonb)$$, 'SB427', null, 'text is refused');
select throws_ok($$select public.update_shop('{"cod_advance_percent":12.5}'::jsonb)$$, 'SB427', null, 'a fraction is refused');
select is((public.update_shop('{"cod_advance_percent":25}'::jsonb) ->> 'cod_advance_percent'), '25', 'the owner sets 25%');
reset role;

-- the public shop JSON carries the EFFECTIVE percent
select is((app_private.storefront_shop('adv-a') ->> 'cod_advance_percent')::int, 25, 'public JSON: 25');
update public.shops set pay_cod = false where owner_id = 'a0000000-0000-4000-8000-000000000001';
select is((app_private.storefront_shop('adv-a') ->> 'cod_advance_percent')::int, 0, 'public JSON: 0 while Pay on Delivery is off');
update public.shops set pay_cod = true where owner_id = 'a0000000-0000-4000-8000-000000000001';
update public.settings set upi_id = null where owner_id = 'a0000000-0000-4000-8000-000000000001';
select is((app_private.storefront_shop('adv-a') ->> 'cod_advance_percent')::int, 0, 'public JSON: 0 once the UPI ID is gone');
update public.settings set upi_id = 'advshop@upi' where owner_id = 'a0000000-0000-4000-8000-000000000001';

-- ---- placing orders ----------------------------------------------------------------------------------------------------
create function public.zz_order(p_method text) returns jsonb language sql as $f$
  select public.place_order(format('{"slug":"adv-a","items":[{"variant_id":"%s","qty":1}],"fulfilment":"pickup",
    "payment_method":"%s","idempotency_key":"%s","requested_for":"%s"}',
    (select id from t where k = 'vA'), p_method, gen_random_uuid(), (now() at time zone 'Asia/Kolkata')::date)::jsonb)
$f$;
grant execute on function public.zz_order(text) to public;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select public.register_customer('Asha Patil', '9876501234');
create temp table r (k text primary key, j jsonb);
grant all on r to public;
insert into r values ('cod', public.zz_order('cod')), ('upi', public.zz_order('upi'));

select is((select j -> 'payment' ->> 'advance_due' from r where k = 'cod')::numeric, 26::numeric, 'cod order: 25% of 101 is Rs 26 up front');
select is((select j -> 'payment' ->> 'advance_paid' from r where k = 'cod'), 'false', 'cod order: the advance is not paid yet');
select is((select j -> 'payment' ->> 'upi_id' from r where k = 'cod'), 'advshop@upi', 'cod order: the UPI ID is shown for the advance');
select is((select j -> 'payment' ->> 'payee_name' from r where k = 'cod'), 'Adv Shop', 'cod order: and the payee');
select is((select j -> 'payment' ->> 'advance_due' from r where k = 'upi')::numeric, 0::numeric, 'upi order: no advance');
select is((select j -> 'payment' ->> 'upi_id' from r where k = 'upi'), 'advshop@upi', 'upi order: still shows the UPI ID');
select is((select j -> 'payment' ->> 'method' from r where k = 'cod'), 'cod', 'the method stays cod');
select is((public.customer_order_get((select (j ->> 'order_id')::uuid from r where k = 'cod')) -> 'payment' ->> 'advance_due')::numeric,
  26::numeric, 'the order page sees the same advance');

-- ---- the customer claims ----------------------------------------------------------------------------------------------
select throws_ok(format($$select public.claim_payment(%L, 'abc')$$, (select j ->> 'order_id' from r where k = 'cod')), 'SB427', null, 'a bad UTR is refused');
select lives_ok(format($$select public.claim_payment(%L, '123456789012')$$, (select j ->> 'order_id' from r where k = 'cod')), 'the customer claims the advance');
select throws_ok(format($$select public.claim_payment(%L, '123456789012')$$, (select j ->> 'order_id' from r where k = 'cod')), 'SB425', null, 'a second claim while one is waiting is refused');

-- ---- the owner rejects, the customer tries again, the owner verifies -----------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select lives_ok(format($$select public.reject_payment(%L, 'Not in my account', %s)$$,
  (select j ->> 'order_id' from r where k = 'cod'),
  (select version_no from public.orders where id = (select (j ->> 'order_id')::uuid from r where k = 'cod'))), 'the owner says it did not arrive');
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select lives_ok(format($$select public.claim_payment(%L, '210987654321')$$, (select j ->> 'order_id' from r where k = 'cod')), 'the customer claims again');
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select lives_ok(format($$select public.verify_payment(%L, %s)$$,
  (select j ->> 'order_id' from r where k = 'cod'),
  (select version_no from public.orders where id = (select (j ->> 'order_id')::uuid from r where k = 'cod'))), 'the owner verifies the advance');
reset role;

select is((select payment_status::text from public.orders where id = (select (j ->> 'order_id')::uuid from r where k = 'cod')), 'pending', 'the order itself is still unpaid');
select is((select payment_claim_status from public.orders where id = (select (j ->> 'order_id')::uuid from r where k = 'cod')), 'verified', 'the advance is marked verified');
select ok((select advance_paid_at is not null from public.orders where id = (select (j ->> 'order_id')::uuid from r where k = 'cod')), 'the time it was verified is kept');
select is((select payment_mode::text from public.orders where id = (select (j ->> 'order_id')::uuid from r where k = 'cod')), null, 'no payment mode yet: the balance is collected on delivery');
select is((app_private.place_order_result((select (j ->> 'order_id')::uuid from r where k = 'cod')) -> 'payment' ->> 'upi_id'), null, 'after it is paid the UPI ID is no longer sent');
select is((app_private.place_order_result((select (j ->> 'order_id')::uuid from r where k = 'cod')) -> 'payment' ->> 'advance_paid'), 'true', 'and the order says the advance is paid');

-- ---- what stays refused --------------------------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select throws_ok(format($$select public.claim_payment(%L, null)$$, (select j ->> 'order_id' from r where k = 'cod')), 'SB425', null, 'no claim once the advance is verified');
reset role;
select throws_ok($$update public.orders set advance_paid_at = now() where payment_method = 'upi'$$, '23514', null, 'an advance cannot be paid on an order that has none');
select throws_ok($$update public.orders set advance_due = -1$$, '23514', null, 'a negative advance is refused');
select lives_ok($$select app_private.advance_for(150, 90)$$, 'advance_for runs');

select * from finish();
rollback;
