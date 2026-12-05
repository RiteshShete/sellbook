-- Online payments, part 2 (customer side): a shop whose own payment gateway is switched on offers "Pay online" at checkout.
--   * app_private.shop_pays_online(owner)   true while the shop's gateway is enabled
--   * storefront_shop                       adds "pay_online": true ONLY for such a shop (absent otherwise, like "theme"), so
--                                           every other shop's public JSON, and every older app, is unchanged
--   * place_order                           accepts payment_method 'online' only for such a shop
--   * switch_to_cod                         an online order that is still unpaid may switch to pay on delivery (the fallback when
--                                           the gateway is down); the customer's "I have paid" claim stays UPI-only
-- The money is confirmed only by provider_confirm_payment (part 1); nothing here marks anything paid.

create function app_private.shop_pays_online(p_owner uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.shop_gateways g where g.owner_id = p_owner and g.enabled);
$$;
revoke all on function app_private.shop_pays_online(uuid) from public, anon, authenticated;
-- no grants: the definer functions that call it (storefront_shop, place_order) run with their owner's rights

create function app_private.patch_function(p_sig regprocedure, p_from text, p_to text) returns void
language plpgsql set search_path = '' as $$
declare
  v_def text := replace(pg_get_functiondef(p_sig), E'\r', '');
begin
  if position(p_from in v_def) = 0 then
    raise exception 'patch target not found in %: %', p_sig, p_from;
  end if;
  execute replace(v_def, p_from, p_to);
end;
$$;

select app_private.patch_function('app_private.place_order(jsonb)'::regprocedure,
  $$v_method not in ('upi', 'cod')$$, $$v_method not in ('upi', 'cod', 'online')$$);
select app_private.patch_function('app_private.place_order(jsonb)'::regprocedure,
  $$or (v_method = 'cod' and not v_shop.pay_cod) then$$,
  $$or (v_method = 'cod' and not v_shop.pay_cod)
     or (v_method = 'online' and not app_private.shop_pays_online(v_shop.owner_id)) then$$);

select app_private.patch_function('app_private.switch_to_cod(uuid)'::regprocedure,
  $$o.payment_method <> 'upi'$$, $$o.payment_method not in ('upi', 'online')$$);

-- only for a shop with its gateway on: every other shop's JSON keeps its exact old shape (the key is absent, not null)
select app_private.patch_function('app_private.storefront_shop(text)'::regprocedure,
  $$else jsonb_build_object('theme', s.theme) end;$$,
  $$else jsonb_build_object('theme', s.theme) end
  || case when app_private.shop_pays_online(s.owner_id) then '{"pay_online": true}'::jsonb else '{}'::jsonb end;$$);

drop function app_private.patch_function(regprocedure, text, text);
