-- Online payments, part 3: a catch-up. If a gateway notification never arrives (or arrives while our function is down), a scheduled
-- job asks the provider directly about every unpaid online order of the last 3 days, every 5 minutes. It uses exactly the same
-- checks as a notification (Edge Function pay-reconcile -> provider status API -> provider_confirm_payment).
-- Needs two Vault secrets to run (no secrets = the job does nothing): pay_reconcile_url, pay_reconcile_secret.

alter table public.orders add column payment_checked_at timestamptz null;

create function app_private.pending_online_orders(p_limit integer default 30) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(s.x), '[]'::jsonb)
    from (select jsonb_build_object('order_id', o.id, 'owner_id', o.owner_id, 'provider', o.payment_provider,
                                    'total_paise', (o.total * 100)::bigint,
                                    'refs', to_jsonb(array_append(o.provider_prior_refs, o.provider_order_ref))) as x
            from public.orders o
           where o.payment_method = 'online' and o.payment_status = 'pending' and o.status <> 'cancelled' and o.deleted_at is null
             and o.provider_order_ref is not null and o.created_at > now() - interval '3 days'
             and (o.payment_checked_at is null or o.payment_checked_at < now() - interval '2 minutes')
           order by o.payment_checked_at nulls first
           limit greatest(1, least(coalesce(p_limit, 30), 100))) s;
$$;

create function app_private.mark_payments_checked(p_orders uuid[]) returns void
language sql security definer set search_path = '' as $$
  update public.orders set payment_checked_at = now() where id = any (p_orders);
$$;

create function public.pending_online_orders(p_limit integer default 30) returns jsonb
  language sql stable security invoker set search_path = '' as $$ select app_private.pending_online_orders(p_limit); $$;
create function public.mark_payments_checked(p_orders uuid[]) returns void
  language sql security invoker set search_path = '' as $$ select app_private.mark_payments_checked(p_orders); $$;

revoke all on function app_private.pending_online_orders(integer), app_private.mark_payments_checked(uuid[]),
  public.pending_online_orders(integer), public.mark_payments_checked(uuid[]) from public, anon, authenticated;
grant execute on function app_private.pending_online_orders(integer), app_private.mark_payments_checked(uuid[]),
  public.pending_online_orders(integer), public.mark_payments_checked(uuid[]) to service_role;

-- The scheduled call. Quietly does nothing without its Vault secrets, and never raises (a cron failure must not matter).
create function app_private.call_pay_reconcile() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_url text;
  v_secret text;
begin
  begin
    select decrypted_secret into v_url from vault.decrypted_secrets where name = 'pay_reconcile_url';
    select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'pay_reconcile_secret';
    if v_url is null or v_secret is null then return; end if;
    if not exists (select 1 from public.orders where payment_method = 'online' and payment_status = 'pending'
                   and status <> 'cancelled' and deleted_at is null and provider_order_ref is not null) then
      return; -- nothing waiting: do not wake the function
    end if;
    perform net.http_post(url := v_url, headers := jsonb_build_object('Content-Type', 'application/json', 'x-reconcile-secret', v_secret),
                          body := '{}'::jsonb, timeout_milliseconds := 20000);
  exception when others then
    raise warning 'call_pay_reconcile: %', sqlerrm;
  end;
end;
$$;
revoke all on function app_private.call_pay_reconcile() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('sellbook-pay-reconcile', '*/5 * * * *', 'select app_private.call_pay_reconcile();');
  else
    raise notice 'pg_cron is not available: schedule app_private.call_pay_reconcile() every 5 minutes yourself';
  end if;
exception when others then
  raise notice 'could not schedule the payment catch-up (%): schedule app_private.call_pay_reconcile() yourself', sqlerrm;
end;
$$;
