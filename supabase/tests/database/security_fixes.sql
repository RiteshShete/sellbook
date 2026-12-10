-- Security review fixes (migration 20261210100000): a child row cannot point at another shop's parent, the public catalogue reads
-- only the product's own variants, and the assets bucket follows the plan. Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email, email_confirmed_at) values
  ('a0000000-0000-4000-8000-0000000000a1', 'a@example.test', now()),
  ('b0000000-0000-4000-8000-0000000000b2', 'b@example.test', now());
insert into public.shop_invites (code, created_by, expires_at)
  select 'SECFIXAAAA', 'a0000000-0000-4000-8000-0000000000a1', now() + interval '1 day';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select public.create_shop('SECFIXAAAA', 'sec-a', 'Sec A');
create temp table t (k text primary key, id uuid);
grant all on t to public;
insert into t select 'pa', (public.upsert_product('{"name":"Cake","variants":[{"name":"500 g","price":"250"}]}'::jsonb) ->> 'id')::uuid;
insert into t select 'va', id from public.variants where name = '500 g';
select lives_ok(format($$insert into t select 'oa', (public.create_order('{"customer_name":"Asha","items":[{"variant_id":"%s","quantity":1}]}'::jsonb)).id$$,
  (select id from t where k = 'va')), 'a shop can still make its own order with its own variants');

select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-0000000000b2","role":"authenticated"}', true);
insert into t select 'pb', (public.upsert_product('{"name":"Ladoo","variants":[{"name":"Box","price":"100"}]}'::jsonb) ->> 'id')::uuid;

-- ---- F1: same owner as the parent -------------------------------------------------------------------
select throws_ok(format($$insert into public.variants (product_id, name, price) values ('%s', 'Pay Rs 1', 1)$$, (select id from t where k = 'pa')),
  '23503', null, 'shop B cannot add a variant under shop A''s product');
select lives_ok(format($$insert into public.variants (product_id, name, price) values ('%s', 'Big box', 180)$$, (select id from t where k = 'pb')),
  'shop B can add a variant under its own product');
select throws_ok(format($$update public.variants set product_id = '%s' where name = 'Big box'$$, (select id from t where k = 'pa')),
  '23503', null, 'shop B cannot move a variant under shop A''s product');
select throws_ok(format($$insert into public.order_items (order_id, quantity) values ('%s', 1)$$, (select id from t where k = 'oa')),
  '23503', null, 'shop B cannot add a line to shop A''s order');
select throws_ok(format($$insert into public.bills (order_id, bill_no, revision, image_path, total_at_generation) values ('%s', 1, 1, 'x', 1)$$, (select id from t where k = 'oa')),
  '23503', null, 'shop B cannot add a bill to shop A''s order');
select throws_ok(format($$insert into public.order_versions (order_id, version_no, reason) values ('%s', 99, 'x')$$, (select id from t where k = 'oa')),
  '23503', null, 'shop B cannot add a version to shop A''s order');

-- The public catalogue ignores a stray cross-shop variant even if one got in (trigger off for this test only).
reset role;
select set_config('request.jwt.claims', '{}', true);
alter table public.variants disable trigger variants_same_owner;
insert into public.variants (owner_id, product_id, name, price, is_active)
  select 'b0000000-0000-4000-8000-0000000000b2', id, 'Fake', 1, true from t where k = 'pa';
alter table public.variants enable trigger variants_same_owner;
update public.shops set is_published = true where slug = 'sec-a';
set local role anon;
select is(jsonb_array_length(public.storefront_catalog('sec-a') -> 'products' -> 0 -> 'variants'), 1,
  'the public catalogue lists only the product''s own shop''s variants');
select is((public.storefront_catalog('sec-a')::text like '%Fake%'), false, 'the stray variant never shows');
reset role;

-- ---- F2: assets follow the plan --------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-0000000000b2","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$insert into storage.objects (bucket_id, name, owner_id, metadata)
  values ('assets', 'b0000000-0000-4000-8000-0000000000b2/2026/logo.png', 'b0000000-0000-4000-8000-0000000000b2', '{"size": 100000}')$$,
  'a shop on a running plan can upload its logo');
select is(public.my_plan() -> 'storage' ->> 'used', '100000', 'the logo counts toward the plan''s storage');
reset role;
select set_config('request.jwt.claims', '{}', true);
update public.subscriptions set ends_at = now() - interval '1 day' where owner_id = 'b0000000-0000-4000-8000-0000000000b2';
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-0000000000b2","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id, metadata)
  values ('assets', 'b0000000-0000-4000-8000-0000000000b2/2026/qr.png', 'b0000000-0000-4000-8000-0000000000b2', '{"size": 100000}')$$,
  '42501', null, 'a plan that has ended cannot upload assets');

select * from finish();
rollback;
