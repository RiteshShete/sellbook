-- Self-service invite code: emailed (never returned), one live code per person, once a minute, refused when
-- mail is not set up, for anon, and for people who already have a shop. Rolled back. Run with `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email, email_confirmed_at) values
  ('a0000000-0000-4000-8000-0000000000a1', 'new@example.test', now()),
  ('a0000000-0000-4000-8000-0000000000a2', 'owner@example.test', now());
insert into public.shop_invites (code, created_by, expires_at) values
  ('INVOWNER01', 'a0000000-0000-4000-8000-0000000000a2', now() + interval '1 day');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);
select public.create_shop('INVOWNER01', 'inv-owner', 'Inv Owner');

-- not set up yet: refused, nothing created
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select throws_ok($$select public.request_shop_invite()$$, 'SB427', null, 'refused while invite mail is not set up');
reset role;
select is((select count(*)::int from public.shop_invites where note = 'self-service'), 0, 'a refused request creates no code');

select vault.create_secret('http://127.0.0.1:9/send-invite', 'invite_mail_url');
select vault.create_secret('test-secret', 'invite_mail_secret');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select is((select public.request_shop_invite() ->> 'sent'), 'true', 'a person without a shop gets a code sent');
select throws_ok($$select public.request_shop_invite()$$, 'SB427', null, 'asking again within a minute is refused');

reset role;
select is((select count(*)::int from public.shop_invites where note = 'self-service' and created_by = 'a0000000-0000-4000-8000-0000000000a1'),
  1, 'one self-service code was created');
select ok((select code ~ '^[A-Za-z0-9]{10}$' and used_by is null and expires_at > now() and emailed_at is not null
  from public.shop_invites where note = 'self-service'), 'it is a valid unused 10-character code');

-- a minute later the same code is sent again, no second code
update public.shop_invites set emailed_at = now() - interval '2 minutes' where note = 'self-service';
set local role authenticated;
select is((select public.request_shop_invite() ->> 'sent'), 'true', 'after a minute it can be sent again');
reset role;
select is((select count(*)::int from public.shop_invites where note = 'self-service'), 1, 'still only one code for that person');

-- who may not
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-0000000000a2","role":"authenticated"}', true);
select throws_ok($$select public.request_shop_invite()$$, 'SB427', null, 'a person who already has a shop is refused');
reset role;
set local role anon;
select throws_ok($$select public.request_shop_invite()$$, '42501', null, 'anon cannot ask for a code');

select * from finish();
rollback;
