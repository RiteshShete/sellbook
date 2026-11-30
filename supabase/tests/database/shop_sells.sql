-- What the shop sells (food / other / both): default, valid values, refusal, and that the public JSON does not carry it.
-- Run with `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (id, email, email_confirmed_at)
values ('d2000000-0000-4000-8000-000000000001', 'sells@example.test', now());
update public.subscriptions set tier = 'pro', ends_at = '2099-01-01' where owner_id = 'd2000000-0000-4000-8000-000000000001';
insert into public.shop_invites (code, created_by, expires_at)
values ('SELLSAAAAA', 'd2000000-0000-4000-8000-000000000001', now() + interval '1 day');

select set_config('request.jwt.claims', '{"sub":"d2000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$select public.create_shop('SELLSAAAAA', 'sells-shop', 'Sells Shop')$$, 'the owner creates a shop');
select is((select sells from public.shops), 'both', 'a new shop sells both by default');
select lives_ok($$select public.update_shop('{"sells":"food"}'::jsonb)$$, 'the owner picks food');
select is((select sells from public.shops), 'food', 'the choice is stored');
select throws_ok($$select public.update_shop('{"sells":"cars"}'::jsonb)$$, '23514', null, 'only food, other or both');
select is((select sells from public.shops), 'food', 'a refused save keeps the old choice');
reset role;
update public.shops set is_published = true where slug = 'sells-shop';
set local role anon;
select is((select public.storefront_shop('sells-shop') ? 'sells'), false, 'the public shop JSON does not carry it');
reset role;

select * from finish();
rollback;
