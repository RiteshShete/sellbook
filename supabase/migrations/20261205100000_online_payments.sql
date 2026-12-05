-- Online payments, part 1 (database): a shop may connect ITS OWN payment-gateway account (Paytm, PhonePe, ...); when it is on,
-- the gateway's signed, re-checked payment status can mark a customer's "online" order paid automatically. The money goes
-- from the customer to the shop's own account: Sellbook never holds it. Without a gateway nothing changes (UPI claim / UTR / cash).
--
--   shop_gateways   one row per shop: provider, test/live, a non-secret merchant id, a Vault secret NAME. The secret itself
--                   lives only in Vault: shops cannot read it back, the app cannot, only the service role (Edge Function) can.
--   payment_events  one row per gateway event that was handled: replay protection (unique per shop, provider, event id).
--   orders          payment_method 'online' + provider reference + the gateway's transaction id (unique per shop+provider).
--
-- Nothing here verifies a payment by itself: provider_confirm_payment() is only callable by the service role (the Edge Function
-- that has already checked the provider's signature AND re-queried the provider's status API) and it re-checks order, amount,
-- currency and the transaction id. Errors: SB431 (transaction id already used), SB432 (test gateway on a published shop).

-- ---------------------------------------------------------------------------
-- 1) Tables
-- ---------------------------------------------------------------------------
create table public.shop_gateways (
  owner_id uuid primary key references public.shops (owner_id) on delete cascade,
  provider text not null check (provider in ('simulator', 'paytm', 'phonepe')),
  mode text not null check (mode in ('test', 'live')),
  merchant_ref text not null check (merchant_ref ~ '^[A-Za-z0-9_.\-]{3,64}$'),
  secret_name text not null,
  enabled boolean not null default false,
  connected_at timestamptz not null default now(),
  tested_at timestamptz null,
  constraint shop_gateways_simulator_is_test check (provider <> 'simulator' or mode = 'test'),
  constraint shop_gateways_enabled_needs_test check (not enabled or tested_at is not null)
);
alter table public.shop_gateways enable row level security;
-- The owner may read the row (no secret in it); every write goes through the functions below.
create policy shop_gateways_select_own on public.shop_gateways for select to authenticated using (owner_id = auth.uid());
revoke all on public.shop_gateways from public, anon, authenticated;
grant select on public.shop_gateways to authenticated;

create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.shops (owner_id) on delete cascade,
  provider text not null,
  event_id text not null check (char_length(event_id) between 1 and 128),
  order_id uuid null references public.orders (id) on delete set null,
  outcome text not null,
  created_at timestamptz not null default now(),
  unique (owner_id, provider, event_id)
);
alter table public.payment_events enable row level security;
revoke all on public.payment_events from public, anon, authenticated; -- no policies: only the definer functions touch it

alter table public.orders drop constraint orders_payment_method_check;
alter table public.orders add constraint orders_payment_method_check check (payment_method in ('upi', 'cod', 'online'));
alter table public.orders
  add column payment_provider text null,
  add column provider_order_ref text null check (provider_order_ref ~ '^[A-Za-z0-9_\-]{8,64}$'),
  add column provider_txn_id text null check (char_length(provider_txn_id) between 1 and 128),
  add column payment_confirmed_by text null check (payment_confirmed_by in ('owner', 'provider')),
  -- every payment attempt gets a fresh reference (a provider refuses to start the same order id twice); older ones still find the order
  add column provider_prior_refs text[] not null default '{}';
create unique index orders_provider_txn_uniq on public.orders (owner_id, payment_provider, provider_txn_id) where provider_txn_id is not null;
create unique index orders_provider_ref_uniq on public.orders (owner_id, provider_order_ref) where provider_order_ref is not null;

-- A test gateway must never be live on a published shop (test "payments" are not money).
create function app_private.shops_gateway_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.is_published and exists (select 1 from public.shop_gateways g where g.owner_id = new.owner_id and g.enabled and g.mode = 'test') then
    raise exception 'switch the payment gateway to live (or off) before publishing' using errcode = 'SB432';
  end if;
  return new;
end;
$$;
create trigger shops_gateway_guard before update of is_published on public.shops
  for each row when (new.is_published) execute function app_private.shops_gateway_guard();

-- ---------------------------------------------------------------------------
-- 2) Owner functions: connect (secret -> Vault), switch on/off, disconnect, read the safe view
-- ---------------------------------------------------------------------------
create function app_private.gateway_view(p_owner uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select case when g.owner_id is null then 'null'::jsonb
              else jsonb_build_object('provider', g.provider, 'mode', g.mode, 'merchant_ref', g.merchant_ref, 'enabled', g.enabled,
                                      'connected_at', g.connected_at, 'tested_at', g.tested_at) end
    from (select 1) s left join public.shop_gateways g on g.owner_id = p_owner;
$$;

create function app_private.connect_gateway(p_provider text, p_mode text, p_merchant_ref text, p_secret text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := app_private.require_shop();
  v_name text;
  v_id uuid;
  v_ref text := btrim(coalesce(p_merchant_ref, ''));
begin
  if p_provider not in ('simulator', 'paytm', 'phonepe') or p_mode not in ('test', 'live') then
    raise exception 'unknown provider or mode' using errcode = '22023';
  end if;
  if v_ref !~ '^[A-Za-z0-9_.\-]{3,64}$' then
    raise exception 'the merchant id has letters, digits, - _ . only' using errcode = '22023';
  end if;
  if char_length(coalesce(p_secret, '')) not between 8 and 1024 then
    raise exception 'the secret key is missing or too short' using errcode = '22023';
  end if;
  v_name := 'gw_' || v_uid::text;
  select id into v_id from vault.secrets where name = v_name;
  if v_id is null then
    perform vault.create_secret(p_secret, v_name, 'payment gateway secret');
  else
    perform vault.update_secret(v_id, p_secret);
  end if;
  insert into public.shop_gateways (owner_id, provider, mode, merchant_ref, secret_name, enabled, connected_at, tested_at)
  values (v_uid, p_provider, p_mode, v_ref, v_name, false, now(), null)
  on conflict (owner_id) do update
     set provider = excluded.provider, mode = excluded.mode, merchant_ref = excluded.merchant_ref,
         enabled = false, connected_at = now(), tested_at = null; -- new keys must be tested again
  return app_private.gateway_view(v_uid);
end;
$$;

create function app_private.set_gateway_enabled(p_enabled boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := app_private.require_shop();
  g public.shop_gateways;
begin
  select * into g from public.shop_gateways where owner_id = v_uid for update;
  if not found then raise exception 'connect a gateway first' using errcode = 'P0002'; end if;
  if p_enabled and g.tested_at is null then
    raise exception 'test the connection first' using errcode = '22023';
  end if;
  if p_enabled and g.mode = 'test' and exists (select 1 from public.shops where owner_id = v_uid and is_published) then
    raise exception 'switch the payment gateway to live (or off) before publishing' using errcode = 'SB432';
  end if;
  update public.shop_gateways set enabled = p_enabled where owner_id = v_uid;
  return app_private.gateway_view(v_uid);
end;
$$;

create function app_private.disconnect_gateway() returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := app_private.require_shop();
  v_name text;
begin
  delete from public.shop_gateways where owner_id = v_uid returning secret_name into v_name;
  if v_name is not null then delete from vault.secrets where name = v_name; end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3) Service-role functions (the Edge Function). Never granted to authenticated or anon.
-- ---------------------------------------------------------------------------
-- The credentials of one shop's gateway, for the Edge Function only.
create function app_private.gateway_credentials(p_owner uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('provider', g.provider, 'mode', g.mode, 'merchant_ref', g.merchant_ref, 'enabled', g.enabled,
                            'secret', (select decrypted_secret from vault.decrypted_secrets where name = g.secret_name))
    from public.shop_gateways g where g.owner_id = p_owner;
$$;

-- The "Test connection" button: the Edge Function reports that the provider accepted the keys.
create function app_private.mark_gateway_tested(p_owner uuid) returns void language sql security definer set search_path = '' as $$
  update public.shop_gateways set tested_at = now() where owner_id = p_owner;
$$;

-- An online order and its shop's gateway, by the reference we gave the provider (a webhook only knows that). Null if it cannot be paid.
create function app_private.order_by_provider_ref(p_ref text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('order_id', o.id, 'owner_id', o.owner_id, 'provider', o.payment_provider, 'total_paise', (o.total * 100)::bigint)
    from public.orders o
   where (o.provider_order_ref = p_ref or p_ref = any (o.provider_prior_refs)) and o.deleted_at is null and o.payment_method = 'online';
$$;

-- The customer starts paying an online order: every attempt gets a fresh provider reference (earlier ones stay valid for late payments) and the Edge Function
-- learns the amount and the provider. Only the order's own customer, only while pending, only while the shop's gateway is on.
create function app_private.begin_online_payment(p_order uuid, p_customer uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  g public.shop_gateways;
begin
  select * into o from public.orders where id = p_order and customer_user_id = p_customer and deleted_at is null for update;
  select * into g from public.shop_gateways where owner_id = o.owner_id and enabled;
  if o.id is null or g.owner_id is null or o.payment_method <> 'online' or o.payment_status <> 'pending' or o.status = 'cancelled' then
    raise exception 'this can''t be done at this stage' using errcode = 'SB425';
  end if;
  update public.orders
     set payment_provider = g.provider,
         provider_prior_refs = case when provider_order_ref is null then provider_prior_refs else array_append(provider_prior_refs, provider_order_ref) end,
         provider_order_ref = 'sb' || replace(gen_random_uuid()::text, '-', '')
   where id = o.id returning * into o;
  return jsonb_build_object('order_id', o.id, 'owner_id', o.owner_id, 'order_no', o.order_no, 'provider', g.provider,
                            'provider_order_ref', o.provider_order_ref, 'total_paise', (o.total * 100)::bigint);
end;
$$;

-- Marks an online order paid from a verified provider status. Idempotent per event id; every rule is re-checked here.
-- Returns {ok, reason, duplicate}. Wrong amount / currency / state are reported, not raised, so the event row stays as a record.
create function app_private.provider_confirm_payment(
  p_order uuid, p_provider text, p_event_id text, p_txn_id text, p_amount numeric, p_currency text, p_paid_at timestamptz)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  g public.shop_gateways;
  v_reason text;
begin
  select * into o from public.orders where id = p_order and deleted_at is null for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'order_not_found'); end if;
  select * into g from public.shop_gateways where owner_id = o.owner_id;

  insert into public.payment_events (owner_id, provider, event_id, order_id, outcome)
  values (o.owner_id, p_provider, p_event_id, o.id, 'received')
  on conflict (owner_id, provider, event_id) do nothing;
  if not found then
    return jsonb_build_object('ok', o.payment_status = 'paid', 'reason', 'duplicate_event', 'duplicate', true);
  end if;

  v_reason := case
    when g.owner_id is null or not g.enabled or g.provider <> p_provider then 'gateway_not_enabled'
    when o.payment_method <> 'online' or o.payment_provider is distinct from p_provider then 'not_an_online_order'
    when o.status = 'cancelled' then 'order_cancelled'
    when o.payment_status = 'paid' then 'already_paid'
    when p_currency is distinct from 'INR' then 'wrong_currency'
    when p_amount is null or round(p_amount, 2) <> o.total then 'amount_mismatch'
    when coalesce(btrim(p_txn_id), '') = '' then 'no_transaction_id'
    else null end;
  if v_reason is not null then
    update public.payment_events set outcome = v_reason where owner_id = o.owner_id and provider = p_provider and event_id = p_event_id;
    return jsonb_build_object('ok', false, 'reason', v_reason);
  end if;

  begin
    update public.orders
       set payment_status = 'paid', payment_mode = 'online', payment_claim_status = 'verified', payment_verified_at = now(),
           provider_txn_id = btrim(p_txn_id), payment_confirmed_by = 'provider', version_no = version_no + 1
     where id = o.id;
  exception
    when unique_violation then raise exception 'that transaction id was already used' using errcode = 'SB431';
    when sqlstate 'SB411' then
      update public.payment_events set outcome = 'shop_readonly' where owner_id = o.owner_id and provider = p_provider and event_id = p_event_id;
      return jsonb_build_object('ok', false, 'reason', 'shop_readonly');
  end;
  perform public.record_order_version(o.id, 'verify', format('Payment confirmed automatically (%s, ref %s)', p_provider, btrim(p_txn_id)));
  update public.payment_events set outcome = 'paid' where owner_id = o.owner_id and provider = p_provider and event_id = p_event_id;
  return jsonb_build_object('ok', true, 'reason', 'paid');
end;
$$;

-- ---------------------------------------------------------------------------
-- 4) Public wrappers (thin) and grants
-- ---------------------------------------------------------------------------
create function public.connect_gateway(p_provider text, p_mode text, p_merchant_ref text, p_secret text) returns jsonb
  language sql security invoker set search_path = '' as $$ select app_private.connect_gateway(p_provider, p_mode, p_merchant_ref, p_secret); $$;
create function public.set_gateway_enabled(p_enabled boolean) returns jsonb
  language sql security invoker set search_path = '' as $$ select app_private.set_gateway_enabled(p_enabled); $$;
create function public.disconnect_gateway() returns void
  language sql security invoker set search_path = '' as $$ select app_private.disconnect_gateway(); $$;
create function public.my_gateway() returns jsonb
  language sql stable security invoker set search_path = '' as $$ select app_private.gateway_view(auth.uid()); $$;
create function public.gateway_credentials(p_owner uuid) returns jsonb
  language sql stable security invoker set search_path = '' as $$ select app_private.gateway_credentials(p_owner); $$;
create function public.mark_gateway_tested(p_owner uuid) returns void
  language sql security invoker set search_path = '' as $$ select app_private.mark_gateway_tested(p_owner); $$;
create function public.order_by_provider_ref(p_ref text) returns jsonb
  language sql stable security invoker set search_path = '' as $$ select app_private.order_by_provider_ref(p_ref); $$;
create function public.begin_online_payment(p_order uuid, p_customer uuid) returns jsonb
  language sql security invoker set search_path = '' as $$ select app_private.begin_online_payment(p_order, p_customer); $$;
create function public.provider_confirm_payment(p_order uuid, p_provider text, p_event_id text, p_txn_id text, p_amount numeric, p_currency text, p_paid_at timestamptz) returns jsonb
  language sql security invoker set search_path = '' as $$ select app_private.provider_confirm_payment(p_order, p_provider, p_event_id, p_txn_id, p_amount, p_currency, p_paid_at); $$;

revoke all on function
  app_private.gateway_view(uuid), app_private.connect_gateway(text, text, text, text), app_private.set_gateway_enabled(boolean),
  app_private.disconnect_gateway(), app_private.gateway_credentials(uuid), app_private.mark_gateway_tested(uuid), app_private.order_by_provider_ref(text), app_private.begin_online_payment(uuid, uuid),
  app_private.provider_confirm_payment(uuid, text, text, text, numeric, text, timestamptz), app_private.shops_gateway_guard(),
  public.connect_gateway(text, text, text, text), public.set_gateway_enabled(boolean), public.disconnect_gateway(), public.my_gateway(),
  public.gateway_credentials(uuid), public.mark_gateway_tested(uuid), public.order_by_provider_ref(text), public.begin_online_payment(uuid, uuid),
  public.provider_confirm_payment(uuid, text, text, text, numeric, text, timestamptz)
  from public, anon, authenticated;

-- Owner: connect / switch / disconnect / read the safe view.
grant execute on function app_private.gateway_view(uuid), app_private.connect_gateway(text, text, text, text),
  app_private.set_gateway_enabled(boolean), app_private.disconnect_gateway(),
  public.connect_gateway(text, text, text, text), public.set_gateway_enabled(boolean), public.disconnect_gateway(), public.my_gateway()
  to authenticated;
-- Edge Function (service role) only: credentials, tested flag, payment context, confirm.
grant usage on schema app_private to service_role;
grant execute on function app_private.gateway_credentials(uuid), app_private.mark_gateway_tested(uuid), app_private.order_by_provider_ref(text), app_private.begin_online_payment(uuid, uuid),
  app_private.provider_confirm_payment(uuid, text, text, text, numeric, text, timestamptz),
  public.gateway_credentials(uuid), public.mark_gateway_tested(uuid), public.order_by_provider_ref(text), public.begin_online_payment(uuid, uuid),
  public.provider_confirm_payment(uuid, text, text, text, numeric, text, timestamptz)
  to service_role;
