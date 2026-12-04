-- Delivered with a corrected delivery charge / discount (and its undo): total follows (B3), one history row with the
-- change in words, a paid order is refused, another shop cannot do it, the version check holds.
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, email, email_confirmed_at) values
  ('a0000000-0000-4000-8000-000000000001', 'a@example.test', now()),
  ('b0000000-0000-4000-8000-000000000002', 'b@example.test', now());
insert into public.shop_invites (code, created_by, expires_at) values
  ('DELIVAAAAA', 'a0000000-0000-4000-8000-000000000001', now() + interval '1 day'),
  ('DELIVBBBBB', 'a0000000-0000-4000-8000-000000000001', now() + interval '1 day');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select public.create_shop('DELIVAAAAA', 'deliv-a', 'Deliv A');
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select public.create_shop('DELIVBBBBB', 'deliv-b', 'Deliv B');
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

create temp table t (k text primary key, id uuid);
insert into t (k, id) select 'p', (public.upsert_product('{"name":"Cake","variants":[{"name":"1 kg","price":"500"}]}'::jsonb) ->> 'id')::uuid;
insert into t (k, id) select 'v', id from public.variants where name = '1 kg';
-- two orders: items 500, delivery charge 60, discount 10 -> total 550
insert into t (k, id) select 'o1', (public.create_order(format(
  '{"customer_name":"Asha","discount":"10","items":[{"variant_id":"%s","quantity":1}]}', (select id from t where k = 'v'))::jsonb)).id;
insert into t (k, id) select 'o2', (public.create_order(format(
  '{"customer_name":"Ravi","items":[{"variant_id":"%s","quantity":1}]}', (select id from t where k = 'v'))::jsonb)).id;

create function pg_temp.o(k text) returns public.orders language sql as
  $$ select * from public.orders where id = (select id from t where t.k = $1) $$;

reset role;
update public.orders set delivery_fee = 60 where id in (select id from t where k = 'o1');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select public.set_order_status((select id from t where k = 'o1'), 'ready', (pg_temp.o('o1')).version_no);
select public.set_order_status((select id from t where k = 'o2'), 'ready', (pg_temp.o('o2')).version_no);

select is((pg_temp.o('o1')).total, 550.00, 'start: items 500 + charge 60 - discount 10');

-- another shop, a stale version, an impossible discount
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select throws_ok(format('select public.set_status_with_charges(%L, %s, ''delivered'', 80, 10)', (select id from t where k = 'o1'), (pg_temp.o('o1')).version_no),
  'P0002', null, 'another shop cannot adjust');
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select throws_ok(format('select public.set_status_with_charges(%L, 99, ''delivered'', 80, 10)', (select id from t where k = 'o1')),
  'SB409', null, 'a stale version is refused');
select throws_ok(format('select public.set_status_with_charges(%L, %s, ''delivered'', 80, 501)', (select id from t where k = 'o1'), (pg_temp.o('o1')).version_no),
  null, null, 'a discount above the items is refused');
select throws_ok(format('select public.set_status_with_charges(%L, %s, ''new'', 80, 10)', (select id from t where k = 'o1'), (pg_temp.o('o1')).version_no),
  '22023', null, 'only ready <-> delivered');

-- the adjustment
select is((public.set_status_with_charges((select id from t where k = 'o1'), (pg_temp.o('o1')).version_no, 'delivered', 80, 25)).total,
  555.00, 'delivered: 500 + 80 - 25');
select is((select (pg_temp.o('o1')).status::text || '/' || (pg_temp.o('o1')).delivery_fee || '/' || (pg_temp.o('o1')).discount),
  'delivered/80.00/25.00', 'status, charge and discount saved together');
select isnt((pg_temp.o('o1')).delivered_at, null, 'delivered_at stamped');
select is((select summary from public.list_order_versions((select id from t where k = 'o1')) order by version_no desc limit 1),
  'Status: ready → delivered; delivery charge ₹60.00 → ₹80.00; discount ₹10.00 → ₹25.00', 'history says it in words');

-- undo puts the earlier charges back
select is((public.set_status_with_charges((select id from t where k = 'o1'), (pg_temp.o('o1')).version_no, 'ready', 60, 10)).total,
  550.00, 'undo: back to ready with the original charges');

-- paid orders: unchanged charges deliver, a changed total is refused
select public.set_payment((select id from t where k = 'o2'), 'paid', 'cash', (pg_temp.o('o2')).version_no);
select throws_ok(format('select public.set_status_with_charges(%L, %s, ''delivered'', 40, 0)', (select id from t where k = 'o2'), (pg_temp.o('o2')).version_no),
  'SB430', null, 'a paid order: changing the total is refused');
select is((public.set_status_with_charges((select id from t where k = 'o2'), (pg_temp.o('o2')).version_no, 'delivered', 0, 0)).status,
  'delivered'::public.order_status, 'a paid order delivers when the charges stay the same');
select is((select summary from public.list_order_versions((select id from t where k = 'o2')) order by version_no desc limit 1),
  'Status: ready → delivered', 'no change words when nothing changed');

select * from finish();
rollback;
