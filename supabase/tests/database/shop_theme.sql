-- Shop look (theme): who may save it, what shape is accepted, and what the public JSON shows. Rolled back at the end.
-- Run with `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, email, email_confirmed_at)
values ('d1000000-0000-4000-8000-000000000001', 'theme@example.test', now());
update public.subscriptions set tier = 'pro', ends_at = '2099-01-01' where owner_id = 'd1000000-0000-4000-8000-000000000001';
insert into public.shop_invites (code, created_by, expires_at)
values ('THEMEAAAAA', 'd1000000-0000-4000-8000-000000000001', now() + interval '1 day');

select set_config('request.jwt.claims', '{"sub":"d1000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$select public.create_shop('THEMEAAAAA', 'theme-shop', 'Theme Shop')$$, 'the owner creates a shop');

-- ---- a valid theme is saved and read back -----------------------------------------------------------------------
select lives_ok($$select public.update_shop('{"theme":{"mode":"dark","colors":{"background":"#14110d","card":"#1f1b16",
  "text":"#f3ede4","muted":"#b3a99b","border":"#3a342c","primary":"#e8b04a","on_primary":"#1a1206","accent":"#7fd1b9"},
  "fonts":{"primary":"playfair","secondary":"inter"}}}'::jsonb)$$, 'the owner saves a theme');
select is((select theme ->> 'mode' from public.shops), 'dark', 'the theme is stored');

-- ---- anything else is refused (check_violation) ------------------------------------------------------------------
select throws_ok($$select public.update_shop('{"theme":{"mode":"dark","colors":{"background":"red","card":"#1f1b16",
  "text":"#f3ede4","muted":"#b3a99b","border":"#3a342c","primary":"#e8b04a","on_primary":"#1a1206","accent":"#7fd1b9"},
  "fonts":{"primary":"playfair","secondary":"inter"}}}'::jsonb)$$, '23514', null, 'a colour must be #rrggbb');
select throws_ok($$select public.update_shop('{"theme":{"mode":"dark","colors":{"background":"#14110d","card":"#1f1b16",
  "text":"#f3ede4","muted":"#b3a99b","border":"#3a342c","primary":"#e8b04a","on_primary":"#1a1206","accent":"#7fd1b9"},
  "fonts":{"primary":"comic-sans","secondary":"inter"}}}'::jsonb)$$, '23514', null, 'a font must be one of the ten');
select throws_ok($$select public.update_shop('{"theme":{"mode":"dark","extra":1,"colors":{"background":"#14110d","card":"#1f1b16",
  "text":"#f3ede4","muted":"#b3a99b","border":"#3a342c","primary":"#e8b04a","on_primary":"#1a1206","accent":"#7fd1b9"},
  "fonts":{"primary":"playfair","secondary":"inter"}}}'::jsonb)$$, '23514', null, 'no unknown keys');
select throws_ok($$select public.update_shop('{"theme":{"mode":"sepia","colors":{"background":"#14110d","card":"#1f1b16",
  "text":"#f3ede4","muted":"#b3a99b","border":"#3a342c","primary":"#e8b04a","on_primary":"#1a1206","accent":"#7fd1b9"},
  "fonts":{"primary":"playfair","secondary":"inter"}}}'::jsonb)$$, '23514', null, 'the mode is light or dark');
select throws_ok($$select public.update_shop('{"theme":{"mode":"dark","colors":{"background":"#14110d","card":"#1f1b16",
  "text":"#f3ede4","muted":"#b3a99b","border":"#3a342c","primary":"#e8b04a","on_primary":"#1a1206"},
  "fonts":{"primary":"playfair","secondary":"inter"}}}'::jsonb)$$, '23514', null, 'all eight colours are needed');
select throws_ok($$select public.update_shop('{"theme":"dark"}'::jsonb)$$, '23514', null, 'the theme must be an object');
select is((select theme -> 'fonts' ->> 'primary' from public.shops), 'playfair', 'a refused save keeps the old theme');

-- ---- JSON null puts the standard look back ------------------------------------------------------------------------
select lives_ok($$select public.update_shop('{"theme":null}'::jsonb)$$, 'the owner resets the look');
select is((select theme from public.shops), null::jsonb, 'the theme is cleared');

-- ---- what the public sees ----------------------------------------------------------------------------------------------
reset role;
update public.shops set is_published = true where slug = 'theme-shop';
set local role anon;
select is((select public.storefront_shop('theme-shop') ? 'theme'), false, 'a shop without a theme returns the same JSON as before');

reset role;
select set_config('request.jwt.claims', '{"sub":"d1000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select is((select public.update_shop('{"theme":{"mode":"light","colors":{"background":"#faf8f4","card":"#ffffff",
  "text":"#1e1b18","muted":"#675f55","border":"#e3dcd0","primary":"#0f6e66","on_primary":"#ffffff","accent":"#5646b0"},
  "fonts":{"primary":"lora","secondary":"mukta"}}}'::jsonb) -> 'theme' ->> 'mode'), 'light', 'update_shop returns the saved theme');

reset role;
set local role anon;
select is((select public.storefront_shop('theme-shop') -> 'theme' -> 'fonts' ->> 'secondary'), 'mukta', 'a shop with a theme shows it to the public');

reset role;
select is(app_private.theme_ok(null), false, 'theme_ok: null is not a theme');
select is(app_private.theme_ok('{}'::jsonb), false, 'theme_ok: an empty object is not a theme');

select * from finish();
rollback;
