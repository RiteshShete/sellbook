-- Payment catch-up: only unpaid, open online orders with a provider reference are listed; the list is for the service role only.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (id, email, email_confirmed_at) values
  ('a0000000-0000-4000-8000-000000000001', 'a@example.test', now()),
  ('c1000000-0000-4000-8000-000000000003', 'c1@example.test', now());
insert into public.shop_invites (code, created_by, expires_at) values ('RECONAAAAA', 'a0000000-0000-4000-8000-000000000001', now() + interval '1 day');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
select public.create_shop('RECONAAAAA', 'recon-a', 'Recon A');
reset role;
insert into public.orders (id, order_no, owner_id, customer_name, source, customer_user_id, fulfilment, delivery_fee, payment_method, payment_provider, provider_order_ref, provider_prior_refs)
values ('00000000-0000-4000-8000-0000000000f1', 1, 'a0000000-0000-4000-8000-000000000001', 'Open', 'customer', 'c1000000-0000-4000-8000-000000000003', 'pickup', 150, 'online', 'simulator', 'sbaaaaaaaaaaaa02', array['sbaaaaaaaaaaaa01']),
       ('00000000-0000-4000-8000-0000000000f2', 2, 'a0000000-0000-4000-8000-000000000001', 'NoRef', 'customer', 'c1000000-0000-4000-8000-000000000003', 'pickup', 150, 'online', 'simulator', null, '{}'),
       ('00000000-0000-4000-8000-0000000000f3', 3, 'a0000000-0000-4000-8000-000000000001', 'Cash', 'customer', 'c1000000-0000-4000-8000-000000000003', 'pickup', 150, 'cod', null, null, '{}');

set local role service_role;
select is(jsonb_array_length(public.pending_online_orders(30)), 1, 'only the open online order with a reference is listed');
select is((public.pending_online_orders(30) -> 0 -> 'refs')::text, '["sbaaaaaaaaaaaa01", "sbaaaaaaaaaaaa02"]', 'all its references, oldest first');
select is((public.pending_online_orders(30) -> 0 ->> 'total_paise'), '15000', 'with the amount in paise');
select lives_ok($$select public.mark_payments_checked(array['00000000-0000-4000-8000-0000000000f1']::uuid[])$$, 'the run marks what it checked');
select is(jsonb_array_length(public.pending_online_orders(30)), 0, 'a freshly checked order waits two minutes before the next look');
reset role;
update public.orders set status = 'cancelled', cancelled_from = 'new', payment_checked_at = null where id = '00000000-0000-4000-8000-0000000000f1';
set local role service_role;
select is(jsonb_array_length(public.pending_online_orders(30)), 0, 'a cancelled order is not listed');
set local role authenticated;
select throws_ok($$select public.pending_online_orders(30)$$, '42501', null, 'a shop cannot list other shops'' orders');

select * from finish();
rollback;
