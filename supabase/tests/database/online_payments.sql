-- Online payments (database): a shop connects its own gateway; the secret never leaves Vault; only the service role can confirm,
-- and only when order, amount, currency, event id and transaction id all check out.
begin;
create extension if not exists pgtap with schema extensions;
select plan(28);

insert into auth.users (id, email, email_confirmed_at) values
  ('a0000000-0000-4000-8000-000000000001', 'a@example.test', now()),
  ('b0000000-0000-4000-8000-000000000002', 'b@example.test', now()),
  ('c1000000-0000-4000-8000-000000000003', 'c1@example.test', now());
insert into public.shop_invites (code, created_by, expires_at) values
  ('PAYGWAAAAA', 'a0000000-0000-4000-8000-000000000001', now() + interval '1 day'),
  ('PAYGWBBBBB', 'a0000000-0000-4000-8000-000000000001', now() + interval '1 day');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select public.create_shop('PAYGWAAAAA', 'gw-a', 'Gateway A');
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select public.create_shop('PAYGWBBBBB', 'gw-b', 'Gateway B');
reset role;
-- three online orders of shop A, total 150.00 each (delivery charge only)
insert into public.orders (id, order_no, owner_id, customer_name, source, customer_user_id, fulfilment, delivery_fee, payment_method, payment_provider)
values ('00000000-0000-4000-8000-0000000000e1', 1, 'a0000000-0000-4000-8000-000000000001', 'One', 'customer', 'c1000000-0000-4000-8000-000000000003', 'pickup', 150, 'online', 'simulator'),
       ('00000000-0000-4000-8000-0000000000e2', 2, 'a0000000-0000-4000-8000-000000000001', 'Two', 'customer', 'c1000000-0000-4000-8000-000000000003', 'pickup', 150, 'online', 'simulator'),
       ('00000000-0000-4000-8000-0000000000e3', 3, 'a0000000-0000-4000-8000-000000000001', 'Three', 'customer', 'c1000000-0000-4000-8000-000000000003', 'pickup', 150, 'online', 'simulator');

-- Owner A connects a (test) gateway
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select is((public.connect_gateway('simulator', 'test', 'MERCHANT_A1', 'super-secret-key-1') ->> 'merchant_ref'), 'MERCHANT_A1', 'the owner connects a gateway');
select is((public.my_gateway() ? 'secret')::text, 'false', 'the safe view has no secret');
select throws_ok($$select * from vault.decrypted_secrets$$, '42501', null, 'a shop cannot read the vault');
select throws_ok($$select public.gateway_credentials('a0000000-0000-4000-8000-000000000001')$$, '42501', null, 'a shop cannot fetch the credentials');
select throws_ok($$insert into public.shop_gateways (owner_id, provider, mode, merchant_ref, secret_name) values ('a0000000-0000-4000-8000-000000000001', 'paytm', 'live', 'XXXXXX', 'x')$$,
  '42501', null, 'no direct writes to the gateway table');
select throws_ok($$select public.connect_gateway('simulator', 'live', 'MERCHANT_A1', 'super-secret-key-1')$$, '23514', null, 'the simulator is test-only');
select throws_ok($$select public.connect_gateway('bogus', 'test', 'MERCHANT_A1', 'super-secret-key-1')$$, '22023', null, 'unknown provider refused');
select throws_ok($$select public.set_gateway_enabled(true)$$, '22023', null, 'cannot switch on before the connection is tested');
select throws_ok($$select public.provider_confirm_payment('00000000-0000-4000-8000-0000000000e1', 'simulator', 'ev0', 'T0', 150, 'INR', now())$$,
  '42501', null, 'an owner cannot call the confirm function');

-- The Edge Function (service role) marks it tested; then the owner can switch it on
set local role service_role;
select lives_ok($$select public.mark_gateway_tested('a0000000-0000-4000-8000-000000000001')$$, 'the service role records a successful test');
select is((public.gateway_credentials('a0000000-0000-4000-8000-000000000001') ->> 'secret'), 'super-secret-key-1', 'the service role can read the secret');
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select is((public.set_gateway_enabled(true) ->> 'enabled'), 'true', 'switched on after a test');
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
select is((select count(*)::int from public.shop_gateways), 0, 'another shop sees no gateway row');

-- Confirmations
reset role;
update public.orders set status = 'cancelled', cancelled_from = 'new' where id = '00000000-0000-4000-8000-0000000000e3';
set local role service_role;
select throws_ok($$select public.begin_online_payment('00000000-0000-4000-8000-0000000000e2', 'b0000000-0000-4000-8000-000000000002')$$, 'SB425', null, 'only the order''s own customer can start paying it');
create temp table ref as select (public.begin_online_payment('00000000-0000-4000-8000-0000000000e2', 'c1000000-0000-4000-8000-000000000003') ->> 'provider_order_ref') as r;
select ok((select r from ref) like 'sb%', 'the customer gets a provider reference');
select isnt((public.begin_online_payment('00000000-0000-4000-8000-0000000000e2', 'c1000000-0000-4000-8000-000000000003') ->> 'provider_order_ref'), (select r from ref), 'every payment attempt gets a fresh reference');
select is((public.order_by_provider_ref((select r from ref)) ->> 'order_id'), '00000000-0000-4000-8000-0000000000e2', 'the older reference still finds the order (a late payment)');
select is((public.order_by_provider_ref((select r from ref)) ->> 'total_paise'), '15000', 'a webhook finds the order by reference, with the amount in paise');
select is((public.provider_confirm_payment('00000000-0000-4000-8000-0000000000e1', 'simulator', 'ev1', 'TXN1', 149.99, 'INR', now()) ->> 'reason'),
  'amount_mismatch', 'a wrong amount is not accepted');
select is((public.provider_confirm_payment('00000000-0000-4000-8000-0000000000e1', 'simulator', 'ev2', 'TXN1', 150, 'USD', now()) ->> 'reason'),
  'wrong_currency', 'a wrong currency is not accepted');
select is((public.provider_confirm_payment('00000000-0000-4000-8000-0000000000e1', 'simulator', 'ev3', 'TXN1', 150, 'INR', now()) ->> 'reason'),
  'paid', 'amount, currency and transaction match: paid');
select is((public.provider_confirm_payment('00000000-0000-4000-8000-0000000000e1', 'simulator', 'ev3', 'TXN1', 150, 'INR', now()) ->> 'reason'),
  'duplicate_event', 'the same event again is a harmless duplicate');
select throws_ok($$select public.provider_confirm_payment('00000000-0000-4000-8000-0000000000e2', 'simulator', 'ev4', 'TXN1', 150, 'INR', now())$$,
  'SB431', null, 'one transaction id cannot pay two orders');
select is((public.provider_confirm_payment('00000000-0000-4000-8000-0000000000e3', 'simulator', 'ev5', 'TXN3', 150, 'INR', now()) ->> 'reason'),
  'order_cancelled', 'a cancelled order is not paid');

reset role;
select is((select payment_status::text || '/' || payment_claim_status || '/' || payment_confirmed_by || '/' || provider_txn_id from public.orders where id = '00000000-0000-4000-8000-0000000000e1'),
  'paid/verified/provider/TXN1', 'the order is paid, verified and marked as confirmed by the provider');

select is((select count(*)::int from public.order_versions where order_id = '00000000-0000-4000-8000-0000000000e1' and reason = 'verify'), 1, 'one history row says it was confirmed automatically');
select throws_ok($$update public.shops set is_published = true where owner_id = 'a0000000-0000-4000-8000-000000000001'$$, 'SB432', null, 'a test gateway on a shop being published is refused');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select public.disconnect_gateway();
reset role;
select is((select count(*)::int from vault.secrets where name = 'gw_a0000000-0000-4000-8000-000000000001') + (select count(*)::int from public.shop_gateways), 0, 'disconnecting removes the row and the secret');

select * from finish();
rollback;
