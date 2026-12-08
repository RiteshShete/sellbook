-- Self-service invite code: a signed-in person without a shop asks for a code and it is EMAILED to the address on
-- their own account. The code is never returned to the caller, so only the owner of that inbox can use it.
--
-- Sending: pg_net POST to the Edge Function "send-invite". URL and shared secret live in Supabase Vault (never in the repo):
--   select vault.create_secret('https://<project-ref>.supabase.co/functions/v1/send-invite', 'invite_mail_url');
--   select vault.create_secret('<long random text, same as the function secret INVITE_SECRET>', 'invite_mail_secret');
-- Until both exist the request is refused with a readable message (nothing is created).

alter table public.shop_invites add column emailed_at timestamptz null;

create function app_private.request_shop_invite()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_email text;
  v_url text;
  v_secret text;
  v_inv public.shop_invites;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if exists (select 1 from public.shops where owner_id = v_uid) then
    raise exception 'you already have a shop' using errcode = 'SB427';
  end if;
  select email into v_email from auth.users where id = v_uid;
  if coalesce(v_email, '') = '' then
    raise exception 'add an email to your account to get an invite code' using errcode = 'SB427';
  end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'invite_mail_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'invite_mail_secret';
  if v_url is null or v_secret is null then
    raise exception 'invite emails are not set up yet, please contact support' using errcode = 'SB427';
  end if;

  -- One live self-service code per person: ask again and the same code is sent again (at most once a minute).
  select * into v_inv from public.shop_invites
   where created_by = v_uid and note = 'self-service' and used_by is null and expires_at > now()
   order by created_at desc limit 1;
  if found then
    if v_inv.emailed_at > now() - interval '1 minute' then
      raise exception 'we just sent a code, wait a minute and try again' using errcode = 'SB427';
    end if;
  else
    insert into public.shop_invites (code, created_by, note, expires_at)
    values (substr(replace(gen_random_uuid()::text, '-', ''), 1, 10), v_uid, 'self-service', now() + interval '7 days')
    returning * into v_inv;
  end if;

  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-invite-secret', v_secret),
    body := jsonb_build_object('email', v_email, 'code', v_inv.code),
    timeout_milliseconds := 5000
  );
  update public.shop_invites set emailed_at = now() where code = v_inv.code;
  return jsonb_build_object('sent', true);
end;
$$;

create function public.request_shop_invite() returns jsonb language sql security invoker set search_path = ''
  as $$ select app_private.request_shop_invite(); $$;

revoke all on function app_private.request_shop_invite(), public.request_shop_invite() from public, anon, authenticated;
grant execute on function app_private.request_shop_invite(), public.request_shop_invite() to authenticated;
