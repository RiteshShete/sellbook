-- Orders list pictures + star ratings: who can rate what, the Pro-plan rule for written reviews, what the list returns,
-- and that nobody can read or write the table directly. Rolled back. `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

insert into auth.users (id, email, email_confirmed_at) values
  ('a0000000-0000-4000-8000-0000000000c1', 'ra@example.test', now()),
  ('b0000000-0000-4000-8000-0000000000c2', 'rb@example.test', now()),
  ('c1000000-0000-4000-8000-0000000000c3', 'rc1@example.test', now()),
  ('c2000000-0000-4000-8000-0000000000c4', 'rc2@example.test', now());
update public.subscriptions set tier = 'base', ends_at = '2099-01-01' where owner_id in
  ('a0000000-0000-4000-8000-0000000000c1', 'b0000000-0000-4000-8000-0000000000c2');
insert into public.shop_invites (code, created_by, expires_at) values
  ('REVAAAAAAA', 'a0000000-0000-4000-8000-0000000000c1', now() + interval '1 day'),
  ('REVBBBBBBB', 'a0000000-0000-4000-8000-0000000000c1', now() + interval '1 day');
create temp table t (k text primary key, id uuid);
grant all on t to public;
create temp table r (k text primary key, j jsonb);
grant all on r to public;

-- ---- two shops (Base plan: star ratings only; the trial plan includes Pro features) ------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
select public.create_shop('REVAAAAAAA', 'rev-a', 'Rev A');
select public.upsert_product('{"name":"Snacks","variants":[{"name":"Box","price":"100"}]}'::jsonb);
update public.settings set shop_address = '12 Market Road';
select public.update_shop('{"whatsapp":"9876543210","delivery_fee":0,"min_order":0,"lead_time_hours":0,"delivery_mode":"both","pay_cod":true}'::jsonb);
select public.set_shop_published(true);
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-0000000000c2","role":"authenticated"}', true);
select public.create_shop('REVBBBBBBB', 'rev-b', 'Rev B');
reset role;
insert into t select 'vA', id from public.variants where owner_id = 'a0000000-0000-4000-8000-0000000000c1';
update public.products set image_paths = array['a0000000-0000-4000-8000-0000000000c1/p1.webp'] where owner_id = 'a0000000-0000-4000-8000-0000000000c1';

create function public.zz_order() returns jsonb language sql as $f$
  select public.place_order(format('{"slug":"rev-a","items":[{"variant_id":"%s","qty":2}],"fulfilment":"pickup",
    "payment_method":"cod","idempotency_key":"%s","requested_for":"%s"}',
    (select id from t where k = 'vA'), gen_random_uuid(), (now() at time zone 'Asia/Kolkata')::date)::jsonb)
$f$;
grant execute on function public.zz_order() to public;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-0000000000c3","role":"authenticated"}', true);
select public.register_customer('Asha Patil', '9876501234');
insert into r values ('o', public.zz_order());
select set_config('request.jwt.claims', '{"sub":"c2000000-0000-4000-8000-0000000000c4","role":"authenticated"}', true);
select public.register_customer('Ravi Kale', '9876501235');
reset role;
insert into t select 'o', (j ->> 'order_id')::uuid from r where k = 'o';

-- ---- not delivered yet ---------------------------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-0000000000c3","role":"authenticated"}', true);
select throws_ok($$select public.rate_order((select id from t where k = 'o'), 5, null)$$, 'SB425', null, 'an order that is not delivered cannot be rated');
reset role;
update public.orders set status = 'delivered', delivered_at = now() where id = (select id from t where k = 'o');

-- ---- the list: pictures, unit count, no rating yet ----------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-0000000000c3","role":"authenticated"}', true);
select is((public.customer_orders_list('rev-a', 20, null) -> 0 ->> 'item_count')::int, 2, 'list: 2 units');
select is((public.customer_orders_list('rev-a', 20, null) -> 0 -> 'items' -> 0 ->> 'image'), 'a0000000-0000-4000-8000-0000000000c1/p1.webp', 'list: the first product picture');
select is((public.customer_orders_list('rev-a', 20, null) -> 0 -> 'items' -> 0 ->> 'name'), 'Snacks', 'list: the line name');
select is(jsonb_array_length(public.customer_orders_list('rev-a', 20, null) -> 0 -> 'items'), 1, 'list: one line');
select is((public.customer_orders_list('rev-a', 20, null) -> 0 -> 'rating'), 'null'::jsonb, 'list: no rating yet');
select is((public.customer_orders_list('rev-a', 20, null) -> 0 ->> 'can_write_review'), 'false', 'list: a Base shop takes star ratings only');

-- ---- rating -----------------------------------------------------------------------------------------------------------------
select throws_ok($$select public.rate_order((select id from t where k = 'o'), 0, null)$$, 'SB427', null, 'rating 0 is refused');
select throws_ok($$select public.rate_order((select id from t where k = 'o'), 6, null)$$, 'SB427', null, 'rating 6 is refused');
select throws_ok($$select public.rate_order((select id from t where k = 'o'), null, null)$$, 'SB427', null, 'no rating is refused');
select throws_ok($$select public.rate_order((select id from t where k = 'o'), 4, 'Lovely snacks')$$, 'SB435', null, 'a written review needs a shop on the Pro plan');
select lives_ok($$select public.rate_order((select id from t where k = 'o'), 5, '   ')$$, 'stars alone are fine (a blank review counts as none)');
select is((public.customer_orders_list('rev-a', 20, null) -> 0 ->> 'rating')::int, 5, 'list: the rating is back');
select is((public.customer_orders_list('rev-a', 20, null) -> 0 -> 'review'), 'null'::jsonb, 'list: and no review');

-- ---- someone else's order ---------------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"c2000000-0000-4000-8000-0000000000c4","role":"authenticated"}', true);
select throws_ok($$select public.rate_order((select id from t where k = 'o'), 1, null)$$, 'P0002', null, 'another customer cannot rate it');
select is(jsonb_array_length(public.customer_orders_list('rev-a', 20, null)), 0, 'and does not see it listed');
reset role;

-- ---- the shop moves to Pro: written reviews are accepted ---------------------------------------------------------------------
update public.subscriptions set tier = 'pro', ends_at = '2099-01-01' where owner_id = 'a0000000-0000-4000-8000-0000000000c1';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-0000000000c3","role":"authenticated"}', true);
select is((public.customer_orders_list('rev-a', 20, null) -> 0 ->> 'can_write_review'), 'true', 'list: a Pro shop takes written reviews');
select lives_ok($$select public.rate_order((select id from t where k = 'o'), 4, '  Lovely snacks  ')$$, 'a rating with a review is accepted');
select is((public.customer_orders_list('rev-a', 20, null) -> 0 ->> 'rating')::int, 4, 'list: the rating changed');
select is((public.customer_orders_list('rev-a', 20, null) -> 0 ->> 'review'), 'Lovely snacks', 'list: the review is trimmed');
select throws_ok($$select public.rate_order((select id from t where k = 'o'), 4, repeat('x', 1001))$$, 'SB427', null, 'a review over 1000 characters is refused');

-- ---- the table is not open ----------------------------------------------------------------------------------------------------
select is((select count(*)::int from public.order_reviews), 0, 'a customer-only account reads nothing from the table');
select throws_ok($$insert into public.order_reviews (order_id, owner_id, customer_user_id, rating) values (gen_random_uuid(), 'a0000000-0000-4000-8000-0000000000c1', 'c1000000-0000-4000-8000-0000000000c3', 5)$$,
  '42501', null, 'a direct insert is refused');
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
select is((select count(*)::int from public.order_reviews), 1, 'the shop owner reads their reviews');
select is((select review from public.order_reviews), 'Lovely snacks', 'including the written one');
select throws_ok($$update public.order_reviews set rating = 1$$, '42501', null, 'the owner cannot change a rating');
select throws_ok($$select public.rate_order((select id from t where k = 'o'), 1, null)$$, 'P0002', null, 'the shop owner cannot rate their own order');
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-0000000000c2","role":"authenticated"}', true);
select is((select count(*)::int from public.order_reviews), 0, 'another shop sees none of them');
reset role;
set local role anon;
select throws_ok($$select public.rate_order(gen_random_uuid(), 5, null)$$, '42501', null, 'a signed-out visitor cannot call rate_order');
reset role;

-- ---- erasing the customer account removes their rating -------------------------------------------------------------------------
-- what the admin erasure does to the orders first (admin_process_deletion), then it deletes the account
update public.orders set customer_name = 'Deleted customer', customer_phone = null, delivery_address = null, customer_user_id = null,
  customer_erased_at = now() where customer_user_id = 'c1000000-0000-4000-8000-0000000000c3';
delete from auth.users where id = 'c1000000-0000-4000-8000-0000000000c3';
select is((select count(*)::int from public.order_reviews), 0, 'deleting the customer account removes the rating');

select * from finish();
rollback;
