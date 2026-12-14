-- Product details (label + value rows) and made-to-order days: what is accepted, who can write it, and that the public shop
-- JSON carries both. Rolled back. `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, email, email_confirmed_at) values
  ('a0000000-0000-4000-8000-0000000000e1', 'pa@example.test', now()),
  ('b0000000-0000-4000-8000-0000000000e2', 'pb@example.test', now());
update public.subscriptions set tier = 'base', ends_at = '2099-01-01' where owner_id in
  ('a0000000-0000-4000-8000-0000000000e1', 'b0000000-0000-4000-8000-0000000000e2');
insert into public.shop_invites (code, created_by, expires_at) values
  ('PDTAAAAAAA', 'a0000000-0000-4000-8000-0000000000e1', now() + interval '1 day'),
  ('PDTBBBBBBB', 'a0000000-0000-4000-8000-0000000000e1', now() + interval '1 day');
create temp table t (k text primary key, id uuid);
grant all on t to public;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000000e1","role":"authenticated"}', true);
select public.create_shop('PDTAAAAAAA', 'pdt-a', 'Details A');
select public.upsert_product('{"name":"Kurta","variants":[{"name":"M","price":"500"}]}'::jsonb);
update public.settings set shop_address = '12 Market Road';
select public.update_shop('{"whatsapp":"9876543210","delivery_fee":0,"min_order":0,"lead_time_hours":0,"delivery_mode":"both","pay_cod":true}'::jsonb);
select public.set_shop_published(true);
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-0000000000e2","role":"authenticated"}', true);
select public.create_shop('PDTBBBBBBB', 'pdt-b', 'Details B');
reset role;
insert into t select 'p', id from public.products where owner_id = 'a0000000-0000-4000-8000-0000000000e1';

select is((select details from public.products where id = (select id from t where k = 'p')), '[]'::jsonb, 'a product starts with no details');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000000e1","role":"authenticated"}', true);
select lives_ok($$update public.products set details = '[{"label":"Fabric","value":"Cotton"},{"label":"Fit","value":"Regular"}]', lead_time_days = 3
                   where id = (select id from t where k = 'p')$$, 'the owner can save details and made-to-order days');
select throws_ok($$update public.products set details = '[{"label":"","value":"x"}]' where id = (select id from t where k = 'p')$$, '23514', null, 'an empty label is refused');
select throws_ok($$update public.products set details = '[{"label":"Fabric"}]' where id = (select id from t where k = 'p')$$, '23514', null, 'a row without a value is refused');
select throws_ok($$update public.products set details = '[{"label":"A","value":"b","extra":"c"}]' where id = (select id from t where k = 'p')$$, '23514', null, 'an extra key is refused');
select throws_ok($$update public.products set details = '{"label":"A","value":"b"}' where id = (select id from t where k = 'p')$$, '23514', null, 'an object instead of a list is refused');
select throws_ok(format($q$update public.products set details = '[{"label":"A","value":"%s"}]' where id = (select id from t where k = 'p')$q$, repeat('x', 201)),
  '23514', null, 'a value over 200 characters is refused');
select throws_ok($$update public.products set details = (select jsonb_agg(jsonb_build_object('label', 'L' || g, 'value', 'v')) from generate_series(1, 9) g)
                   where id = (select id from t where k = 'p')$$, '23514', null, 'more than 8 rows are refused');
select throws_ok($$update public.products set lead_time_days = 0 where id = (select id from t where k = 'p')$$, '23514', null, 'made to order: 0 days is refused');
select throws_ok($$update public.products set lead_time_days = 91 where id = (select id from t where k = 'p')$$, '23514', null, 'made to order: over 90 days is refused');

select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-0000000000e2","role":"authenticated"}', true);
update public.products set details = '[{"label":"Hacked","value":"yes"}]' where id = (select id from t where k = 'p');
reset role;
select is((select details -> 0 ->> 'label' from public.products where id = (select id from t where k = 'p')), 'Fabric', 'another shop cannot change my details');

select is((select p -> 'details' -> 0 ->> 'value' from jsonb_array_elements(public.storefront_catalog('pdt-a') -> 'products') p), 'Cotton', 'the public shop JSON carries the details');
select is((select (p ->> 'lead_time_days')::int from jsonb_array_elements(public.storefront_catalog('pdt-a') -> 'products') p), 3, 'the public shop JSON carries the made-to-order days');

select * from finish();
rollback;
