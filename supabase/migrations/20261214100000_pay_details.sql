-- UPI details BEFORE the order is placed (owner approved the contract change, 12 Dec 2026).
-- The checkout payment step shows the shop's UPI QR, so the customer can pay and then place the order. The UPI ID used to
-- appear only in the order response (place_order_result), so it was only visible after Place Order.
--
-- Design: a NEW function for SIGNED-IN customers only. The public shop JSON (storefront_shop, anon) is NOT changed, so the
-- UPI ID is still not readable by visitors who are not signed in. The details are the same ones the order response would
-- give for a UPI order, and only while they would be used: the shop takes UPI (pay_upi), or takes Pay on Delivery with an
-- advance (cod_advance_percent > 0). Otherwise both fields are null. Nothing is written; the app never verifies a payment.
create function app_private.pay_details(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  r record;
begin
  if auth.uid() is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  select s.owner_id, s.pay_upi, st.upi_id, st.payee_name into r
    from public.shops s
    join public.settings st on st.owner_id = s.owner_id
   where lower(s.slug) = lower(coalesce(p_slug, '')) and s.is_published and s.deleted_at is null;
  if not found then
    raise exception 'this shop cannot take orders right now' using errcode = 'SB420';
  end if;
  if app_private.valid_vpa(r.upi_id) and coalesce(btrim(r.payee_name), '') <> ''
     and (r.pay_upi or app_private.cod_advance_percent(r.owner_id) > 0) then
    return jsonb_build_object('upi_id', r.upi_id, 'payee_name', btrim(r.payee_name));
  end if;
  return jsonb_build_object('upi_id', null, 'payee_name', null);
end;
$$;
create function public.pay_details(p_slug text) returns jsonb
language sql stable security invoker set search_path = '' as $$ select app_private.pay_details(p_slug); $$;

revoke all on function app_private.pay_details(text), public.pay_details(text) from public, anon, authenticated;
grant execute on function app_private.pay_details(text), public.pay_details(text) to authenticated;
