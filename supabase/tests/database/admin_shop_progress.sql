-- Admin: set-up progress per shop. Only a platform admin may read it. Rolled back at the end.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, email, email_confirmed_at) values
  ('d3000000-0000-4000-8000-000000000001', 'progress@example.test', now()),
  ('d3000000-0000-4000-8000-0000000000aa', 'padmin@example.test', now());
insert into public.platform_admins (user_id) values ('d3000000-0000-4000-8000-0000000000aa');
insert into public.shop_invites (code, created_by, expires_at)
values ('PROGAAAAAA', 'd3000000-0000-4000-8000-000000000001', now() + interval '1 day');

select set_config('request.jwt.claims', '{"sub":"d3000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$select public.create_shop('PROGAAAAAA', 'progress-shop', 'Progress Shop')$$, 'the owner creates a shop');
select throws_ok($$select * from public.admin_shop_progress()$$, '42501', 'not allowed', 'a shop owner cannot read the progress list');

reset role;
select set_config('request.jwt.claims', '{"sub":"d3000000-0000-4000-8000-0000000000aa","role":"authenticated"}', true);
set local role authenticated;
select is((select has_product from public.admin_shop_progress() where owner_id = 'd3000000-0000-4000-8000-000000000001'), false, 'a new shop has no product yet');
select is((select pay_ok from public.admin_shop_progress() where owner_id = 'd3000000-0000-4000-8000-000000000001'), true, 'pay on delivery is on by default');

reset role;
insert into public.products (id, owner_id, name) values ('d3000000-0000-4000-8000-0000000000b1', 'd3000000-0000-4000-8000-000000000001', 'Chakli');
insert into public.variants (product_id, owner_id, name, price) values ('d3000000-0000-4000-8000-0000000000b1', 'd3000000-0000-4000-8000-000000000001', 'Retail', 150);
select set_config('request.jwt.claims', '{"sub":"d3000000-0000-4000-8000-0000000000aa","role":"authenticated"}', true);
set local role authenticated;
select is((select has_product from public.admin_shop_progress() where owner_id = 'd3000000-0000-4000-8000-000000000001'), true, 'a sellable product counts');
select is((select is_published from public.admin_shop_progress() where owner_id = 'd3000000-0000-4000-8000-000000000001'), false, 'not published yet');

select * from finish();
rollback;
