-- DPDP: erasing a customer account (admin only), the deletion log and the consent log. Everything is rolled back.
begin;
create extension if not exists pgtap with schema extensions;
select plan(23);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('a1000000-0000-4000-8000-000000000001', 'admin@example.test', now(), '{}'),
  ('b1000000-0000-4000-8000-000000000002', 'shop@example.test', now(), '{}'),
  ('c1000000-0000-4000-8000-000000000003', 'asha@example.test', now(), '{"terms_version":"2026-11-23"}'),
  ('c2000000-0000-4000-8000-000000000004', 'ravi@example.test', now(), '{}');
insert into public.platform_admins (user_id) values ('a1000000-0000-4000-8000-000000000001');
insert into public.customer_profiles (user_id, name, phone) values
  ('c1000000-0000-4000-8000-000000000003', 'Asha', '919876543210'),
  ('c2000000-0000-4000-8000-000000000004', 'Ravi', '919123456780');
insert into public.customer_addresses (user_id, name, phone, line1, city, pincode)
  values ('c1000000-0000-4000-8000-000000000003', 'Asha', '919876543210', '12 Market Rd', 'Pune', '411001');
insert into public.orders (owner_id, order_no, customer_name, customer_phone, source, customer_user_id, fulfilment, payment_method, delivery_address) values
  ('b1000000-0000-4000-8000-000000000002', 1, 'Asha', '919876543210', 'customer', 'c1000000-0000-4000-8000-000000000003', 'delivery', 'cod', '{"line1":"12 Market Rd"}'),
  ('b1000000-0000-4000-8000-000000000002', 2, 'Ravi', '919123456780', 'customer', 'c2000000-0000-4000-8000-000000000004', 'delivery', 'cod', '{"line1":"5 Lake Rd"}');

-- ---- consent log -------------------------------------------------------------------------------------------------
select is((select count(*)::int from public.consent_log where user_id = 'c1000000-0000-4000-8000-000000000003'), 1, 'a sign-up that sent a Terms version is logged');
select is((select terms_version from public.consent_log where user_id = 'c1000000-0000-4000-8000-000000000003'), '2026-11-23', 'with that version');
select is((select count(*)::int from public.consent_log where user_id = 'c2000000-0000-4000-8000-000000000004'), 0, 'a sign-up without a version logs nothing');

select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.consent_log), 1, 'a user reads their own consent record');
select throws_ok($$insert into public.consent_log (user_id, terms_version) values ('c1000000-0000-4000-8000-000000000003', 'x')$$, '42501', null, 'but cannot write it');
select set_config('request.jwt.claims', '{"sub":"c2000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
select is((select count(*)::int from public.consent_log), 0, 'and never someone else''s');

-- ---- requests ----------------------------------------------------------------------------------------------------
select lives_ok($$select public.request_account_deletion()$$, 'a customer asks to be deleted');
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
select lives_ok($$select public.request_account_deletion()$$, 'so does another');
select throws_ok($$select * from public.admin_deletion_requests()$$, '42501', 'not allowed', 'a customer cannot list requests');
select throws_ok($$select public.admin_process_deletion('c2000000-0000-4000-8000-000000000004')$$, '42501', 'not allowed', 'a customer cannot erase anyone');
select throws_ok($$select * from public.deletion_log$$, '42501', null, 'nobody reads the log directly');

reset role;
select set_config('request.jwt.claims', '{"sub":"b1000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$select public.request_account_deletion()$$, 'a shop owner asks too');

reset role;
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.admin_deletion_requests()), 3, 'the admin sees all three');
select is((select kind from public.admin_deletion_requests() where user_id = 'c1000000-0000-4000-8000-000000000003'), 'customer', 'a customer account is marked customer');
select is((select kind from public.admin_deletion_requests() where user_id = 'b1000000-0000-4000-8000-000000000002'), 'owner', 'a shop account is marked owner');
select throws_ok($$select public.admin_process_deletion('b1000000-0000-4000-8000-000000000002')$$, '22023', null, 'a shop account is not erased by this');
select throws_ok($$select public.admin_process_deletion('a1000000-0000-4000-8000-000000000001')$$, 'P0002', null, 'no request, no erasure');

-- ---- erasure -----------------------------------------------------------------------------------------------------
select lives_ok($$select public.admin_process_deletion('c1000000-0000-4000-8000-000000000003')$$, 'the admin erases the customer');
reset role;
select is((select count(*)::int from auth.users where id = 'c1000000-0000-4000-8000-000000000003'), 0, 'the account is gone');
select is((select count(*)::int from public.customer_profiles where user_id = 'c1000000-0000-4000-8000-000000000003')
        + (select count(*)::int from public.customer_addresses where user_id = 'c1000000-0000-4000-8000-000000000003'), 0, 'with the profile and saved addresses');
select is((select customer_name || '|' || coalesce(customer_phone, '-') || '|' || coalesce(delivery_address::text, '-') || '|' ||
                  (customer_user_id is null)::text || '|' || (customer_erased_at is not null)::text
             from public.orders where owner_id = 'b1000000-0000-4000-8000-000000000002' and customer_erased_at is not null),
  'Deleted customer|-|-|true|true', 'the order stays but no longer knows who it was');
select is((select count(*)::int from public.deletion_log where kind = 'customer'), 1, 'the erasure is logged without personal data');
select is((select customer_name from public.orders where customer_user_id = 'c2000000-0000-4000-8000-000000000004'), 'Ravi', 'another customer''s order is untouched');

select * from finish();
rollback;
