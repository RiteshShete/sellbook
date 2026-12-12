-- pay_details: the shop's UPI details for a SIGNED-IN customer before the order exists. Rolled back. `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email, email_confirmed_at) values
  ('a0000000-0000-4000-8000-000000000001', 'a@example.test', now()),
  ('c1000000-0000-4000-8000-000000000003', 'c1@example.test', now());
update public.subscriptions set tier = 'pro', ends_at = '2099-01-01' where owner_id = 'a0000000-0000-4000-8000-000000000001';
insert into public.shop_invites (code, created_by, expires_at)
  values ('PAYDAAAAAA', 'a0000000-0000-4000-8000-000000000001', now() + interval '1 day');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select public.create_shop('PAYDAAAAAA', 'pay-a', 'Pay A');
select public.upsert_product('{"name":"Snacks","variants":[{"name":"A","price":"101"}]}'::jsonb);
update public.settings set shop_address = '12 Market Road', upi_id = 'payshop@upi', payee_name = '  Pay Shop  ';
select public.update_shop('{"whatsapp":"9876543210","delivery_fee":0,"min_order":0,"lead_time_hours":0,"delivery_mode":"both","pay_upi":true,"pay_cod":false}'::jsonb);
select public.set_shop_published(true);
reset role;

-- a signed-in customer sees the details
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select is(public.pay_details('pay-a') ->> 'upi_id', 'payshop@upi', 'a customer gets the UPI ID');
select is(public.pay_details('pay-a') ->> 'payee_name', 'Pay Shop', 'and the trimmed payee name');
select is(public.pay_details('PAY-A') ->> 'upi_id', 'payshop@upi', 'the slug is case-insensitive');
select throws_ok($$select public.pay_details('no-such-shop')$$, 'SB420', null, 'an unknown shop is refused');
reset role;

-- anonymous visitors cannot call it, and the public shop JSON still has no UPI ID
set local role anon;
select throws_ok($$select public.pay_details('pay-a')$$, '42501', null, 'anon cannot run pay_details');
reset role;
select ok(not (app_private.storefront_shop('pay-a')::text like '%payshop@upi%'), 'the public shop JSON does not carry the UPI ID');

-- UPI off and no advance: nothing is shown
update public.shops set pay_upi = false, pay_cod = true where owner_id = 'a0000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select is(public.pay_details('pay-a') ->> 'upi_id', null, 'UPI off and no advance: no UPI ID');
reset role;

-- Pay on Delivery with an advance: shown again
update public.shops set cod_advance_percent = 20 where owner_id = 'a0000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select is(public.pay_details('pay-a') ->> 'upi_id', 'payshop@upi', 'Pay on Delivery with an advance: the UPI ID is shown');
reset role;

-- an unusable UPI ID or a missing payee: nothing is shown
update public.settings set payee_name = '' where owner_id = 'a0000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select is(public.pay_details('pay-a') ->> 'upi_id', null, 'no payee name: nothing shown');
reset role;
update public.settings set payee_name = 'Pay Shop', upi_id = 'not a upi id' where owner_id = 'a0000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select is(public.pay_details('pay-a') ->> 'upi_id', null, 'an invalid UPI ID: nothing shown');

-- an unpublished shop is not served
reset role;
update public.shops set is_published = false where owner_id = 'a0000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select throws_ok($$select public.pay_details('pay-a')$$, 'SB420', null, 'an unpublished shop is refused');

select * from finish();
rollback;
