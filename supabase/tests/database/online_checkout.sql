-- Online payments, customer side: only a shop whose gateway is ON offers "online"; the public JSON of every other shop is unchanged.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, email, email_confirmed_at) values ('a0000000-0000-4000-8000-000000000001', 'a@example.test', now());
insert into public.shop_invites (code, created_by, expires_at) values ('ONLINEAAAA', 'a0000000-0000-4000-8000-000000000001', now() + interval '1 day');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select public.create_shop('ONLINEAAAA', 'online-a', 'Online A');
select public.connect_gateway('simulator', 'test', 'MERCHANT_A1', 'super-secret-key-1');
reset role;

select is(app_private.shop_pays_online('a0000000-0000-4000-8000-000000000001'), false, 'a connected but switched-off gateway offers nothing');
update public.shop_gateways set tested_at = now(), enabled = true where owner_id = 'a0000000-0000-4000-8000-000000000001';
select is(app_private.shop_pays_online('a0000000-0000-4000-8000-000000000001'), true, 'switched on: the shop offers online payment');
select is(app_private.shop_pays_online('b0000000-0000-4000-8000-000000000002'), false, 'an unknown shop offers nothing');

-- the patched functions really know about "online"
select ok(pg_get_functiondef('app_private.place_order(jsonb)'::regprocedure) like '%shop_pays_online%', 'place_order checks the gateway for online orders');
select ok(pg_get_functiondef('app_private.place_order(jsonb)'::regprocedure) like '%''online''%', 'place_order accepts the online method');
select ok(pg_get_functiondef('app_private.switch_to_cod(uuid)'::regprocedure) like '%''online''%', 'an unpaid online order may switch to cash');
select ok(pg_get_functiondef('app_private.storefront_shop(text)'::regprocedure) like '%pay_online%', 'the public shop JSON can carry pay_online');
select ok(pg_get_functiondef('app_private.storefront_shop(text)'::regprocedure) like '%else ''{}''::jsonb end%', 'and omits the key for every other shop');

select * from finish();
rollback;
