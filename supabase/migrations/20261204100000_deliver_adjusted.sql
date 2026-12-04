-- Delivered with a correction: mark a ready order Delivered and, in the same step, set the delivery charge and/or the
-- discount (the courier's real charge can differ from the amount the shop defined). Also the undo of that step
-- (delivered -> ready) putting the earlier charges back. One transaction, one history row: the version delta keeps the new
-- delivery_fee / discount / total, the version before keeps the original, and the summary says both in words (Activity
-- shows it). The total is recomputed by the orders_set_total trigger (B3), so Sales and the bill follow automatically.
-- Refused when the order is already paid and the total would change: set it back to pending first (SB430).

create function app_private.set_status_with_charges(
  p_id uuid, p_version integer, p_to public.order_status, p_delivery_fee numeric, p_discount numeric)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.orders := app_private.owner_lock_order(p_id, p_version);
  r public.orders;
  v_fee numeric(12, 2) := round(coalesce(p_delivery_fee, o.delivery_fee), 2);
  v_disc numeric(12, 2) := round(coalesce(p_discount, o.discount), 2);
  v_summary text := format('Status: %s → %s', o.status, p_to);
begin
  if not ((o.status = 'ready' and p_to = 'delivered') or (o.status = 'delivered' and p_to = 'ready')) then
    raise exception 'cannot move an order from % to %', o.status, p_to using errcode = '22023';
  end if;
  if o.source = 'customer' and o.confirmation_status in ('pending', 'declined') then
    raise exception 'confirm this customer order first' using errcode = 'SB425';
  end if;
  if v_fee < 0 or v_disc < 0 then
    raise exception 'charges cannot be negative' using errcode = '22023';
  end if;
  if o.payment_status = 'paid' and (v_fee <> o.delivery_fee or v_disc <> o.discount) then
    raise exception 'this order is already paid: mark it unpaid before changing the charges' using errcode = 'SB430';
  end if;

  if v_fee <> o.delivery_fee then
    v_summary := v_summary || format('; delivery charge ₹%s → ₹%s', o.delivery_fee, v_fee);
  end if;
  if v_disc <> o.discount then
    v_summary := v_summary || format('; discount ₹%s → ₹%s', o.discount, v_disc);
  end if;

  update public.orders
     set status = p_to, delivery_fee = v_fee, discount = v_disc, version_no = version_no + 1
   where id = o.id;

  perform public.check_order_rules(o.id); -- B9 and the discount cap
  perform public.record_order_version(o.id, 'status', v_summary);

  select * into r from public.orders where id = o.id;
  return r;
end;
$$;

create function public.set_status_with_charges(
  p_id uuid, p_version integer, p_to public.order_status, p_delivery_fee numeric, p_discount numeric)
returns public.orders language sql security invoker set search_path = ''
as $$ select * from app_private.set_status_with_charges(p_id, p_version, p_to, p_delivery_fee, p_discount); $$;

revoke all on function app_private.set_status_with_charges(uuid, integer, public.order_status, numeric, numeric),
  public.set_status_with_charges(uuid, integer, public.order_status, numeric, numeric) from public, anon;
grant execute on function app_private.set_status_with_charges(uuid, integer, public.order_status, numeric, numeric),
  public.set_status_with_charges(uuid, integer, public.order_status, numeric, numeric) to authenticated;
