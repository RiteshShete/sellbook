-- Pay on Delivery with an advance. A shop can ask for a percentage of the total up front by UPI; the rest is paid on delivery.
-- Same trust model as UPI orders: the customer files "I have paid" (claim_payment), only the owner's tap (verify_payment) says
-- it arrived. The order stays payment_status 'pending' until the balance is collected, so the reports (B4/B5) do not change.
--
--   shops.cod_advance_percent   0 = no advance (default), 1..90. Only counts while pay_cod is on AND the shop's UPI ID and
--                               payee name are valid (app_private.cod_advance_percent), so a customer is never asked to pay
--                               to an ID that does not exist. It is part of the public shop JSON as the EFFECTIVE percent.
--   orders.advance_due          rupees asked up front, fixed when the order is placed (whole rupees, rounded up).
--   orders.advance_paid_at      set by verify_payment on a pay-on-delivery order with an advance.
--
-- The claim columns are reused (payment_claim_status, claim_count, payment_reference), so Needs-action, alerts and the owner's
-- verify / not-received buttons work unchanged. Two CHECKs that tied a claim to a UPI order are widened for exactly this case.
-- Existing functions are patched in place with app_private.patch_function (dropped at the end), like earlier migrations.

alter table public.shops
  add column cod_advance_percent smallint not null default 0,
  add constraint shops_cod_advance_percent_range check (cod_advance_percent between 0 and 90);

alter table public.orders
  add column advance_due numeric(12,2) not null default 0,
  add column advance_paid_at timestamptz,
  add constraint orders_advance_due_check check (advance_due >= 0),
  add constraint orders_advance_paid_needs_due check (advance_paid_at is null or advance_due > 0);

alter table public.orders drop constraint orders_claim_needs_upi;
alter table public.orders add constraint orders_claim_needs_upi check (
  payment_claim_status <> 'claimed'
  or (payment_status = 'pending'
      and (payment_method = 'upi' or (payment_method = 'cod' and advance_due > 0 and advance_paid_at is null))));

alter table public.orders drop constraint orders_verified_is_paid;
alter table public.orders add constraint orders_verified_is_paid check (
  payment_claim_status <> 'verified' or payment_status = 'paid' or advance_paid_at is not null);

-- ---------------------------------------------------------------------------
-- Helpers (one place for the rule, mirrored by src/features/storefront/checkout/advance.ts)
-- ---------------------------------------------------------------------------
-- The percentage a customer is really asked for: the shop's setting, but 0 unless Pay on Delivery is on and UPI is usable.
create function app_private.cod_advance_percent(p_owner uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case when s.pay_cod and app_private.valid_vpa(st.upi_id) and coalesce(btrim(st.payee_name), '') <> ''
              then s.cod_advance_percent::integer else 0 end
    from public.shops s
    join public.settings st on st.owner_id = s.owner_id
   where s.owner_id = p_owner and s.deleted_at is null;
$$;

-- The advance for a total: the percentage rounded UP to a whole rupee, never more than the total.
create function app_private.advance_for(p_total numeric, p_percent integer)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case when coalesce(p_percent, 0) > 0 and p_total > 0
              then least(p_total, ceil(p_total * p_percent / 100.0)) else 0 end;
$$;

create function app_private.patch_function(p_sig regprocedure, p_from text, p_to text)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_def text := replace(pg_get_functiondef(p_sig), E'\r', '');
begin
  if position(p_from in v_def) = 0 then
    raise exception 'patch target not found in %: %', p_sig, p_from;
  end if;
  execute replace(v_def, p_from, p_to);
end;
$$;

-- ---------------------------------------------------------------------------
-- Owner: the setting (update_shop) and the public shop JSON
-- ---------------------------------------------------------------------------
select app_private.patch_function('app_private.update_shop(jsonb)'::regprocedure,
  $$'pay_upi', 'pay_cod', 'theme', 'sells'];$$,
  $$'pay_upi', 'pay_cod', 'theme', 'sells', 'cod_advance_percent'];$$);
select app_private.patch_function('app_private.update_shop(jsonb)'::regprocedure,
  E'  update public.shops s set\n',
  $$  if p ? 'cod_advance_percent' then
    if coalesce(p ->> 'cod_advance_percent', '') !~ '^[0-9]{1,2}$' or (p ->> 'cod_advance_percent')::integer > 90 then
      raise exception 'the advance must be a whole number from 0 to 90' using errcode = 'SB427';
    end if;
    if (p ->> 'cod_advance_percent')::integer > 0 and not exists (
         select 1 from public.settings st
          where st.owner_id = v_uid and app_private.valid_vpa(st.upi_id) and coalesce(btrim(st.payee_name), '') <> '') then
      raise exception 'set your UPI ID and payee name in Settings first' using errcode = 'SB427';
    end if;
  end if;
  update public.shops s set
$$);
select app_private.patch_function('app_private.update_shop(jsonb)'::regprocedure,
  E'    sells = coalesce(p ->> ''sells'', sells)\n',
  E'    sells = coalesce(p ->> ''sells'', sells),\n    cod_advance_percent = coalesce((p ->> ''cod_advance_percent'')::smallint, cod_advance_percent)\n');
select app_private.patch_function('app_private.storefront_shop(text)'::regprocedure,
  E'    ''pay_cod'', s.pay_cod,\n',
  E'    ''pay_cod'', s.pay_cod,\n    ''cod_advance_percent'', app_private.cod_advance_percent(s.owner_id),\n');

-- ---------------------------------------------------------------------------
-- Customer: place_order stores the advance, the order JSON shows what to pay, claim_payment accepts it
-- ---------------------------------------------------------------------------
select app_private.patch_function('app_private.place_order(jsonb)'::regprocedure,
  'confirmation_status, payment_method, idempotency_key)',
  'confirmation_status, payment_method, idempotency_key, advance_due)');
select app_private.patch_function('app_private.place_order(jsonb)'::regprocedure,
  $$'customer', v_uid, v_fulf, v_addr, v_fee, 'pending', v_method, v_key)$$,
  $$'customer', v_uid, v_fulf, v_addr, v_fee, 'pending', v_method, v_key,
            case when v_method = 'cod'
                 then app_private.advance_for(v_total, app_private.cod_advance_percent(v_shop.owner_id)) else 0 end)$$);

-- UPI details are sent while there is something to pay by UPI: an unpaid UPI order, or an unpaid advance.
select app_private.patch_function('app_private.place_order_result(uuid)'::regprocedure,
  $$'upi_id', case when o.payment_method = 'upi' and o.payment_status = 'pending' then s.upi_id end,$$,
  $$'upi_id', case when o.payment_status = 'pending' and (o.payment_method = 'upi'
                      or (o.payment_method = 'cod' and o.advance_due > 0 and o.advance_paid_at is null)) then s.upi_id end,$$);
select app_private.patch_function('app_private.place_order_result(uuid)'::regprocedure,
  $$'payee_name', case when o.payment_method = 'upi' and o.payment_status = 'pending' then s.payee_name end))$$,
  $$'payee_name', case when o.payment_status = 'pending' and (o.payment_method = 'upi'
                      or (o.payment_method = 'cod' and o.advance_due > 0 and o.advance_paid_at is null)) then s.payee_name end,
      'advance_due', o.advance_due,
      'advance_paid', o.advance_paid_at is not null))$$);

select app_private.patch_function('app_private.claim_payment(uuid, text)'::regprocedure,
  $$if o.payment_method <> 'upi' or o.payment_status <> 'pending' or o.status = 'cancelled'$$,
  $$if (o.payment_method <> 'upi' and not (o.payment_method = 'cod' and o.advance_due > 0 and o.advance_paid_at is null))
     or o.payment_status <> 'pending' or o.status = 'cancelled'$$);

-- ---------------------------------------------------------------------------
-- Owner: verify_payment on an advance records the advance, the order itself stays unpaid
-- ---------------------------------------------------------------------------
select app_private.patch_function('app_private.verify_payment(uuid, integer)'::regprocedure,
  $$if o.source <> 'customer' or o.payment_method <> 'upi' or o.payment_status <> 'pending'$$,
  $$if o.source <> 'customer' or o.payment_status <> 'pending'
     or (o.payment_method <> 'upi' and not (o.payment_method = 'cod' and o.advance_due > 0 and o.advance_paid_at is null))$$);
select app_private.patch_function('app_private.verify_payment(uuid, integer)'::regprocedure,
  E'  update public.orders\n     set payment_status = ''paid'', payment_mode = ''online'', payment_claim_status = ''verified'',\n         payment_verified_at = now(), version_no = version_no + 1\n   where id = o.id;\n  perform public.record_order_version(o.id, ''verify'', ''Payment verified'');\n',
  E'  if o.payment_method = ''cod'' then\n    update public.orders\n       set payment_claim_status = ''verified'', advance_paid_at = now(), payment_verified_at = now(),\n           version_no = version_no + 1\n     where id = o.id;\n    perform public.record_order_version(o.id, ''verify'', ''Advance verified'');\n  else\n    update public.orders\n       set payment_status = ''paid'', payment_mode = ''online'', payment_claim_status = ''verified'',\n           payment_verified_at = now(), version_no = version_no + 1\n     where id = o.id;\n    perform public.record_order_version(o.id, ''verify'', ''Payment verified'');\n  end if;\n');

drop function app_private.patch_function(regprocedure, text, text);
