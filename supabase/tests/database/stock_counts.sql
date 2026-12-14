-- Stock counts per variant: how "left" is worked out, the refusal at checkout (SB436), what frees stock, what the public
-- shop JSON shows, and who may call the new functions. Rolled back. `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(23);

insert into auth.users (id, email, email_confirmed_at) values
  ('a0000000-0000-4000-8000-0000000000d1', 'sa@example.test', now()),
  ('b0000000-0000-4000-8000-0000000000d2', 'sb@example.test', now()),
  ('c1000000-0000-4000-8000-0000000000d3', 'sc1@example.test', now());
update public.subscriptions set tier = 'base', ends_at = '2099-01-01' where owner_id in
  ('a0000000-0000-4000-8000-0000000000d1', 'b0000000-0000-4000-8000-0000000000d2');
insert into public.shop_invites (code, created_by, expires_at) values
  ('STKAAAAAAA', 'a0000000-0000-4000-8000-0000000000d1', now() + interval '1 day'),
  ('STKBBBBBBB', 'a0000000-0000-4000-8000-0000000000d1', now() + interval '1 day');
create temp table t (k text primary key, id uuid);
grant all on t to public;
create temp table r (k text primary key, j jsonb);
grant all on r to public;

-- ---- shop A: product Alpha (Tracked + Open variants), product Beta (one tracked variant) ----------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000000d1","role":"authenticated"}', true);
select public.create_shop('STKAAAAAAA', 'stk-a', 'Stock A');
select public.upsert_product('{"name":"Alpha","variants":[{"name":"Tracked","price":"100"},{"name":"Open","price":"50"}]}'::jsonb);
select public.upsert_product('{"name":"Beta","variants":[{"name":"Solo","price":"70"}]}'::jsonb);
update public.settings set shop_address = '12 Market Road';
select public.update_shop('{"whatsapp":"9876543210","delivery_fee":0,"min_order":0,"lead_time_hours":0,"delivery_mode":"both","pay_cod":true}'::jsonb);
select public.set_shop_published(true);
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-0000000000d2","role":"authenticated"}', true);
select public.create_shop('STKBBBBBBB', 'stk-b', 'Stock B');
reset role;
insert into t select 'pA', id from public.products where owner_id = 'a0000000-0000-4000-8000-0000000000d1' and name = 'Alpha';
insert into t select 'vT', id from public.variants where owner_id = 'a0000000-0000-4000-8000-0000000000d1' and name = 'Tracked';
insert into t select 'vO', id from public.variants where owner_id = 'a0000000-0000-4000-8000-0000000000d1' and name = 'Open';
insert into t select 'pB', id from public.products where owner_id = 'a0000000-0000-4000-8000-0000000000d1' and name = 'Beta';
insert into t select 'vS', id from public.variants where owner_id = 'a0000000-0000-4000-8000-0000000000d1' and name = 'Solo';

create function public.zz_order(p_variant uuid, p_qty integer) returns jsonb language sql as $f$
  select public.place_order(format('{"slug":"stk-a","items":[{"variant_id":"%s","qty":%s}],"fulfilment":"pickup",
    "payment_method":"cod","idempotency_key":"%s","requested_for":"%s"}',
    p_variant, p_qty, gen_random_uuid(), (now() at time zone 'Asia/Kolkata')::date)::jsonb)
$f$;
grant execute on function public.zz_order(uuid, integer) to public;
create function public.zz_left(p_variant uuid) returns text language sql as $f$
  select public.stock_left_for(array[p_variant]) ->> p_variant::text
$f$;
grant execute on function public.zz_left(uuid) to public;

-- ---- setting stock ------------------------------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000000d1","role":"authenticated"}', true);
select is(public.zz_left((select id from t where k = 'vT')), null, 'a new variant is not tracked (no number)');
select public.upsert_product(format('{"id":"%s","name":"Alpha","variants":[
  {"id":"%s","name":"Tracked","price":"100","stock_qty":3},{"id":"%s","name":"Open","price":"50"}]}',
  (select id from t where k = 'pA'), (select id from t where k = 'vT'), (select id from t where k = 'vO'))::jsonb);
select public.upsert_product(format('{"id":"%s","name":"Beta","variants":[{"id":"%s","name":"Solo","price":"70","stock_qty":1}]}',
  (select id from t where k = 'pB'), (select id from t where k = 'vS'))::jsonb);
select is(public.zz_left((select id from t where k = 'vT')), '3', 'stock 3 is saved: 3 left');
select is(public.zz_left((select id from t where k = 'vO')), null, 'the other variant stays untracked');
reset role;
select throws_ok($$update public.variants set stock_qty = -1 where name = 'Tracked'$$, '23514', null, 'a negative stock is refused');

-- ---- ordering ------------------------------------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-0000000000d3","role":"authenticated"}', true);
select public.register_customer('Asha Patil', '9876501234');
insert into r values ('o1', public.zz_order((select id from t where k = 'vT'), 2));
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000000d1","role":"authenticated"}', true);
select is(public.zz_left((select id from t where k = 'vT')), '1', 'an order for 2 leaves 1');
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-0000000000d3","role":"authenticated"}', true);
select throws_ok($$select public.zz_order((select id from t where k = 'vT'), 2)$$, 'SB436', null, 'ordering 2 when 1 is left is refused');
reset role;
select is((select count(*)::int from public.order_items where variant_id = (select id from t where k = 'vT')), 1, 'the refused order left no lines behind');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-0000000000d3","role":"authenticated"}', true);
select lives_ok($$select public.zz_order((select id from t where k = 'vT'), 1)$$, 'ordering the last piece works');
select throws_ok($$select public.zz_order((select id from t where k = 'vT'), 1)$$, 'SB436', null, 'nothing left: refused');
select lives_ok($$select public.zz_order((select id from t where k = 'vO'), 40)$$, 'an untracked variant has no limit');

-- ---- what the public shop shows ---------------------------------------------------------------------------------------
select is((select v ->> 'stock_left' from jsonb_array_elements(public.storefront_catalog('stk-a') -> 'products') p,
                  jsonb_array_elements(p -> 'variants') v where v ->> 'name' = 'Tracked'), '0', 'the shop JSON shows 0 left');
select is((select v ->> 'stock_left' from jsonb_array_elements(public.storefront_catalog('stk-a') -> 'products') p,
                  jsonb_array_elements(p -> 'variants') v where v ->> 'name' = 'Open'), null, 'untracked: no number in the shop JSON');
select is((select (p ->> 'is_available')::boolean from jsonb_array_elements(public.storefront_catalog('stk-a') -> 'products') p
            where p ->> 'name' = 'Alpha'), true, 'a product with another variant still left stays on sale');
select lives_ok($$select public.zz_order((select id from t where k = 'vS'), 1)$$, 'the only piece of Beta can be ordered');
select is((select (p ->> 'is_available')::boolean from jsonb_array_elements(public.storefront_catalog('stk-a') -> 'products') p
            where p ->> 'name' = 'Beta'), false, 'a product whose every variant is sold out is shown as not available');

-- ---- what frees stock ------------------------------------------------------------------------------------------------------
reset role;
update public.orders set status = 'cancelled', cancelled_from = 'new' where id = (select (j ->> 'order_id')::uuid from r where k = 'o1');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000000d1","role":"authenticated"}', true);
select is(public.zz_left((select id from t where k = 'vT')), '2', 'cancelling the order for 2 gives 2 back');
reset role;
update public.orders set deleted_at = now() where id = (select o.id from public.orders o join public.order_items i on i.order_id = o.id
                                                         where i.variant_id = (select id from t where k = 'vT') and o.status <> 'cancelled');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000000d1","role":"authenticated"}', true);
select is(public.zz_left((select id from t where k = 'vT')), '3', 'trashing the other order gives its piece back');

-- ---- editing -------------------------------------------------------------------------------------------------------------------
select public.upsert_product(format('{"id":"%s","name":"Alpha","variants":[{"id":"%s","name":"Tracked","price":"110"}]}',
  (select id from t where k = 'pA'), (select id from t where k = 'vT'))::jsonb);
select is(public.zz_left((select id from t where k = 'vT')), '3', 'saving the product without a stock key leaves the stock alone');
select public.upsert_product(format('{"id":"%s","name":"Alpha","variants":[{"id":"%s","name":"Tracked","price":"110","stock_qty":10}]}',
  (select id from t where k = 'pA'), (select id from t where k = 'vT'))::jsonb);
select is(public.zz_left((select id from t where k = 'vT')), '10', 'setting the stock again starts a fresh count');
select public.upsert_product(format('{"id":"%s","name":"Alpha","variants":[{"id":"%s","name":"Tracked","price":"110","stock_qty":null}]}',
  (select id from t where k = 'pA'), (select id from t where k = 'vT'))::jsonb);
select is(public.zz_left((select id from t where k = 'vT')), null, 'a null stock switches tracking off');

-- ---- who may call what ---------------------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-0000000000d2","role":"authenticated"}', true);
select is(public.stock_left_for(array[(select id from t where k = 'vS')]), '{}'::jsonb, 'another shop sees nothing about my variants');
select throws_ok($$select app_private.stock_left((select id from t where k = 'vS'))$$, '42501', null, 'the raw helper is not callable by a signed-in user');
reset role;
set local role anon;
select throws_ok($$select public.stock_left_for(array[gen_random_uuid()])$$, '42501', null, 'anon cannot call stock_left_for');

select * from finish();
rollback;
