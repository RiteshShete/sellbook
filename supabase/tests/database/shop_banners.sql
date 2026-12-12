-- Shop banners: owner-only writes through functions (5 max, own pictures, own products, plan check), RLS, and the public read.
-- Everything is rolled back. Run with `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

insert into auth.users (id, email, email_confirmed_at) values
  ('a0000000-0000-4000-8000-0000000000b1', 'ba@example.test', now()),
  ('b0000000-0000-4000-8000-0000000000b2', 'bb@example.test', now()),
  ('c0000000-0000-4000-8000-0000000000b3', 'bc@example.test', now());
update public.subscriptions set tier = 'pro', ends_at = '2099-01-01' where owner_id in
  ('a0000000-0000-4000-8000-0000000000b1', 'b0000000-0000-4000-8000-0000000000b2');
insert into public.shop_invites (code, created_by, expires_at) values
  ('BANAAAAAAA', 'a0000000-0000-4000-8000-0000000000b1', now() + interval '1 day'),
  ('BANBBBBBBB', 'a0000000-0000-4000-8000-0000000000b1', now() + interval '1 day');
create temp table t (k text primary key, id uuid);
grant all on t to public;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000000b1","role":"authenticated"}', true);
select public.create_shop('BANAAAAAAA', 'ban-a', 'Ban A');
select public.upsert_product('{"name":"Laddoo","variants":[{"name":"Box","price":"150"}]}'::jsonb);
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-0000000000b2","role":"authenticated"}', true);
select public.create_shop('BANBBBBBBB', 'ban-b', 'Ban B');
select public.upsert_product('{"name":"Barfi","variants":[{"name":"Box","price":"200"}]}'::jsonb);
reset role;
insert into t select 'pA', id from public.products where owner_id = 'a0000000-0000-4000-8000-0000000000b1';
insert into t select 'pB', id from public.products where owner_id = 'b0000000-0000-4000-8000-0000000000b2';

-- ---- the owner adds ---------------------------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000000b1","role":"authenticated"}', true);
select lives_ok($$insert into t select 'b1', public.add_banner('a0000000-0000-4000-8000-0000000000b1/banners/1.webp', (select id from t where k = 'pA'))$$,
  'the owner adds a banner linked to their product');
select lives_ok($$insert into t select 'b2', public.add_banner('a0000000-0000-4000-8000-0000000000b1/banners/2.webp', null)$$,
  'a banner needs no product link');
select is((select count(*)::int from public.shop_banners), 2, 'the owner reads their banners');
select throws_ok($$insert into public.shop_banners (owner_id, image_path) values ('a0000000-0000-4000-8000-0000000000b1', 'a0000000-0000-4000-8000-0000000000b1/banners/x.webp')$$,
  '42501', null, 'a direct insert is refused (functions only)');
select throws_ok($$update public.shop_banners set image_path = 'x/y/z.webp'$$, '42501', null, 'a direct update is refused');
select throws_ok($$select public.add_banner('b0000000-0000-4000-8000-0000000000b2/banners/3.webp', null)$$, 'SB422', null,
  'another shop''s picture folder is refused');
select throws_ok($$select public.add_banner('a0000000-0000-4000-8000-0000000000b1/banners/../../x.webp', null)$$, 'SB422', null,
  'a path with .. is refused');
select throws_ok($$select public.add_banner('a0000000-0000-4000-8000-0000000000b1/banners/4.webp', (select id from t where k = 'pB'))$$, 'SB422', null,
  'another shop''s product cannot be linked');

-- ---- the cap of 5 -----------------------------------------------------------------------------------------------------
select lives_ok($$select public.add_banner('a0000000-0000-4000-8000-0000000000b1/banners/' || g || '.webp', null) from generate_series(3, 5) g$$,
  'banners 3 to 5 are accepted');
select throws_ok($$select public.add_banner('a0000000-0000-4000-8000-0000000000b1/banners/6.webp', null)$$, 'SB434', null, 'the sixth is refused');

-- ---- relink and remove ------------------------------------------------------------------------------------------------
select lives_ok($$select public.set_banner_product((select id from t where k = 'b2'), (select id from t where k = 'pA'))$$, 'the link can be changed');
select throws_ok($$select public.set_banner_product((select id from t where k = 'b2'), (select id from t where k = 'pB'))$$, 'SB422', null,
  'and cannot point at another shop''s product');
select lives_ok($$select public.set_banner_product((select id from t where k = 'b2'), null)$$, 'and can be cleared');

-- ---- another shop cannot touch them -----------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-0000000000b2","role":"authenticated"}', true);
select is((select count(*)::int from public.shop_banners), 0, 'shop B sees none of shop A''s banners');
select throws_ok($$select public.remove_banner((select id from t where k = 'b1'))$$, 'P0002', null, 'shop B cannot remove them');
select throws_ok($$select public.set_banner_product((select id from t where k = 'b1'), null)$$, 'P0002', null, 'or relink them');

-- ---- the public read --------------------------------------------------------------------------------------------------
reset role;
set local role anon;
select is(public.storefront_banners('ban-a'), '[]'::jsonb, 'an unpublished shop shows no banners');
select throws_ok('select 1 from public.shop_banners', '42501', null, 'anon cannot read the table');
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000000b1","role":"authenticated"}', true);
update public.settings set shop_address = '1 Road', upi_id = 'a@upi', payee_name = 'Ban A';
select public.update_shop('{"whatsapp":"9876543210","delivery_fee":0,"min_order":0,"lead_time_hours":0,"delivery_mode":"both","pay_cod":true}'::jsonb);
select is((select public.set_shop_published(true) ->> 'published'), 'true', 'shop A is published');
reset role;
set local role anon;
select is(jsonb_array_length(public.storefront_banners('ban-a')), 5, 'anon sees the five banners of a published shop');
select is(public.storefront_banners('ban-a') -> 0 ->> 'product_name', 'Laddoo', 'the first one carries its product name');
select is((public.storefront_banners('BAN-A') -> 0 ->> 'product_id')::uuid, (select id from t where k = 'pA'), 'and its product id (slug is case-insensitive)');
select is(public.storefront_banners('ban-a') -> 1 -> 'product_id', 'null'::jsonb, 'a banner without a link has no product');
select is(public.storefront_banners('no-such-shop'), '[]'::jsonb, 'an unknown shop shows none');
reset role;
update public.products set is_active = false where id = (select id from t where k = 'pA');
set local role anon;
select is(public.storefront_banners('ban-a') -> 0 -> 'product_id', 'null'::jsonb, 'a product taken off sale drops the link, not the banner');
reset role;

-- ---- remove -----------------------------------------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000000b1","role":"authenticated"}', true);
select is((select public.remove_banner((select id from t where k = 'b1'))), 'a0000000-0000-4000-8000-0000000000b1/banners/1.webp',
  'remove returns the picture path so the file can be deleted');
select is((select count(*)::int from public.shop_banners where deleted_at is null), 4, 'the removed banner is gone');
select lives_ok($$select public.add_banner('a0000000-0000-4000-8000-0000000000b1/banners/7.webp', null)$$, 'a place is free again');

-- ---- a customer-only account and an ended plan -------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-4000-8000-0000000000b3","role":"authenticated"}', true);
select public.register_customer('Cust', '9876543211');
select is((select count(*)::int from public.shop_banners), 0, 'a customer account reads no owner banners');
select throws_ok($$select public.add_banner('c0000000-0000-4000-8000-0000000000b3/banners/1.webp', null)$$, 'SB420', null, 'and cannot add one');
reset role;
update public.subscriptions set ends_at = now() - interval '200 days' where owner_id = 'a0000000-0000-4000-8000-0000000000b1';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000000b1","role":"authenticated"}', true);
select throws_ok($$select public.remove_banner((select id from t where k = 'b2'))$$, 'SB411', null, 'a locked plan cannot change banners');
reset role;

select * from finish();
rollback;
