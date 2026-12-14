-- Stock counts per variant (owner request, 14 Dec 2026).
-- variants.stock_qty = how many the owner has; NULL = not tracked (unlimited, as before). "Left" is worked out, not
-- stored: stock_qty minus the pieces on orders created since the owner last set it (stock_set_at), ignoring cancelled
-- and trashed orders. So cancelling, declining or trashing an order frees the stock with no extra code, and every order
-- path (owner-made and customer) counts. Only the customer's place_order REFUSES (SB436); the owner may still add an
-- order that goes over (they know their shelf). place_order locks the variants first so two orders cannot both take the last piece.
alter table public.variants
  add column stock_qty integer null check (stock_qty >= 0 and stock_qty <= 1000000),
  add column stock_set_at timestamptz not null default now();
create index if not exists order_items_variant_id_idx on public.order_items (variant_id);

create function app_private.stock_left(p_variant uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select case when v.stock_qty is null then null
         else greatest(0, v.stock_qty - coalesce((
           select sum(oi.quantity)::integer
             from public.order_items oi
             join public.orders o on o.id = oi.order_id
            where oi.variant_id = v.id and o.created_at >= v.stock_set_at
              and o.status <> 'cancelled' and o.deleted_at is null), 0)) end
    from public.variants v where v.id = p_variant;
$$;
revoke all on function app_private.stock_left(uuid) from public, anon, authenticated;

-- The owner's product form shows the number left (not the number once typed). Own variants only.
create function app_private.stock_left_for(p_ids uuid[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(v.id::text, app_private.stock_left(v.id)), '{}'::jsonb)
    from public.variants v
   where v.id = any(coalesce(p_ids, '{}')) and v.owner_id = (select auth.uid());
$$;
create function public.stock_left_for(p_ids uuid[]) returns jsonb
language sql stable security invoker set search_path = '' as $$ select app_private.stock_left_for(p_ids); $$;
revoke all on function app_private.stock_left_for(uuid[]), public.stock_left_for(uuid[]) from public, anon, authenticated;
grant execute on function app_private.stock_left_for(uuid[]), public.stock_left_for(uuid[]) to authenticated;

CREATE OR REPLACE FUNCTION app_private.place_order(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := (select auth.uid());
  v_allowed text[] := array['slug', 'items', 'fulfilment', 'address', 'address_id', 'requested_for', 'notes',
                            'payment_method', 'idempotency_key'];
  v_bad text;
  v_prof public.customer_profiles;
  v_shop public.shops;
  v_set public.settings;
  v_plan record;
  v_key uuid;
  v_existing uuid;
  v_fulf text := p ->> 'fulfilment';
  v_method text := p ->> 'payment_method';
  v_date date;
  v_earliest date;
  v_notes text := nullif(btrim(coalesce(p ->> 'notes', '')), '');
  v_addr jsonb;
  v_a public.customer_addresses;
  v_e jsonb;
  v_missing uuid[] := '{}';
  v_short text[] := '{}';
  v_left integer;
  v_nlines integer;
  v_subtotal numeric := 0;
  v_savings numeric := 0;
  v_fee numeric := 0;
  v_total numeric;
  v_lines jsonb := '[]'::jsonb;
  r record;
  v_oid uuid;
  v_name text;
  v_phone text;
begin
  -- 1) caller
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select * into v_prof from public.customer_profiles where user_id = v_uid;
  if not found then
    raise exception 'register as a customer first' using errcode = '42501';
  end if;

  -- 2) input shape: nothing the browser should not send (no price, total or owner id)
  if jsonb_typeof(p) <> 'object' then
    raise exception 'invalid order' using errcode = 'SB427';
  end if;
  select k into v_bad from jsonb_object_keys(p) k where k <> all (v_allowed) limit 1;
  if v_bad is not null then
    raise exception 'unexpected field: %', v_bad using errcode = 'SB427';
  end if;
  if jsonb_typeof(p -> 'items') is distinct from 'array' then
    raise exception 'the cart is empty' using errcode = 'SB427';
  end if;
  for v_e in select value from jsonb_array_elements(p -> 'items') loop
    if jsonb_typeof(v_e) <> 'object' or exists (select 1 from jsonb_object_keys(v_e) k where k not in ('variant_id', 'qty'))
       or jsonb_typeof(v_e -> 'qty') is distinct from 'number' or coalesce(v_e ->> 'qty', '') !~ '^[0-9]{1,3}$'
       or coalesce(v_e ->> 'variant_id', '') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
      raise exception 'check your cart' using errcode = 'SB427';
    end if;
  end loop;
  begin
    v_key := (p ->> 'idempotency_key')::uuid;
    v_date := (p ->> 'requested_for')::date;
  exception when others then
    raise exception 'check the order details' using errcode = 'SB427';
  end;
  if v_key is null or v_date is null or v_fulf not in ('delivery', 'pickup') or v_method not in ('upi', 'cod', 'online')
     or (v_notes is not null and char_length(v_notes) > 300) then
    raise exception 'check the order details' using errcode = 'SB427';
  end if;

  -- 3) shop
  select * into v_shop from public.shops
   where lower(slug) = lower(coalesce(p ->> 'slug', '')) and is_published and deleted_at is null;
  if not found or not v_shop.accepts_orders then
    raise exception 'this shop cannot take orders right now' using errcode = 'SB420';
  end if;
  select * into v_set from public.settings where owner_id = v_shop.owner_id;
  select * into v_plan from app_private.plan_state(v_shop.owner_id);
  if coalesce(v_plan.status, 'locked') not in ('trial', 'active') then
    raise exception 'this shop cannot take orders right now' using errcode = 'SB420';
  end if;

  -- 4) blocked
  if exists (select 1 from public.shop_customers
              where owner_id = v_shop.owner_id and customer_user_id = v_uid and is_blocked) then
    raise exception 'this shop cannot take your order' using errcode = 'SB426';
  end if;

  -- 5) a retry of an order that already went through
  select id into v_existing from public.orders where customer_user_id = v_uid and idempotency_key = v_key;
  if found then
    return app_private.place_order_result(v_existing);
  end if;

  -- 6) fulfilment and payment must be allowed by the shop
  if (v_fulf = 'delivery' and v_shop.delivery_mode = 'pickup') or (v_fulf = 'pickup' and v_shop.delivery_mode = 'delivery') then
    raise exception 'check the order details' using errcode = 'SB427';
  end if;
  if (v_method = 'upi' and not (v_shop.pay_upi and app_private.valid_vpa(v_set.upi_id)
                                and coalesce(btrim(v_set.payee_name), '') <> ''))
     or (v_method = 'cod' and not v_shop.pay_cod)
     or (v_method = 'online' and not app_private.shop_pays_online(v_shop.owner_id)) then
    raise exception 'check the order details' using errcode = 'SB427';
  end if;

  -- 7) lines: merge duplicates, then price everything from the catalogue (never from the browser)
  select count(*) into v_nlines from (select distinct (e ->> 'variant_id') from jsonb_array_elements(p -> 'items') e) d;
  if v_nlines < 1 or v_nlines > 30 then
    raise exception 'check your cart' using errcode = 'SB427';
  end if;
  -- stock: lock the variants in a fixed order so two orders for the last piece cannot both pass
  perform 1 from public.variants where owner_id = v_shop.owner_id
     and id in (select (e ->> 'variant_id')::uuid from jsonb_array_elements(p -> 'items') e) order by id for update;
  for r in
    select l.variant_id, l.qty, v.id as vid, pr.id as pid, v.name as vname, pr.name as pname, v.price,
           public.effective_price(v) as eff, v.cost_price, v.size_amount, v.size_unit, v.offer_label, l.pos
      from (select (e ->> 'variant_id')::uuid as variant_id, sum((e ->> 'qty')::integer) as qty, min(ord) as pos
              from jsonb_array_elements(p -> 'items') with ordinality t(e, ord) group by 1) l
      left join public.variants v on v.id = l.variant_id and v.owner_id = v_shop.owner_id
                                  and v.deleted_at is null and v.is_active
      left join public.products pr on pr.id = v.product_id and pr.deleted_at is null and pr.is_active and pr.is_available
     order by l.pos
  loop
    if r.qty < 1 or r.qty > 50 then
      raise exception 'check the quantities' using errcode = 'SB427';
    end if;
    if r.vid is null or r.pid is null then
      v_missing := v_missing || r.variant_id;
      continue;
    end if;
    v_left := app_private.stock_left(r.vid);
    if v_left is not null and r.qty > v_left then
      v_short := v_short || (r.vid::text || ':' || v_left::text);
      continue;
    end if;
    v_subtotal := v_subtotal + r.eff * r.qty;
    v_savings := v_savings + (r.price - r.eff) * r.qty;
    v_lines := v_lines || jsonb_build_object(
      'variant_id', r.vid, 'product_name', r.pname, 'variant_name', r.vname, 'unit_price', r.eff,
      'list_price', r.price, 'offer_label', case when r.eff < r.price then r.offer_label end,
      'cost_price', r.cost_price, 'size_amount', r.size_amount, 'size_unit', r.size_unit,
      'quantity', r.qty, 'position', jsonb_array_length(v_lines));
  end loop;
  if cardinality(v_missing) > 0 then
    raise exception 'some items are no longer available' using errcode = 'SB422', hint = array_to_string(v_missing, ',');
  end if;

  if cardinality(v_short) > 0 then
    raise exception 'not enough stock' using errcode = 'SB436', hint = array_to_string(v_short, ',');
  end if;

  -- 8) date, minimum, caps, delivery fee
  v_earliest := ((now() + make_interval(hours => v_shop.lead_time_hours)) at time zone 'Asia/Kolkata')::date;
  if v_date < v_earliest or v_date > ((now() at time zone 'Asia/Kolkata')::date + 30) then
    raise exception 'the earliest date is %', to_char(v_earliest, 'DD Mon') using errcode = 'SB423', hint = v_earliest::text;
  end if;
  if v_subtotal < v_shop.min_order then
    raise exception 'the minimum order is Rs %', v_shop.min_order using errcode = 'SB421';
  end if;
  if (select count(*) from public.orders o
       where o.customer_user_id = v_uid and o.owner_id = v_shop.owner_id and o.status in ('new', 'ready')
         and o.deleted_at is null) >= 5 then
    raise exception 'please wait until your earlier orders are completed' using errcode = 'SB424';
  end if;
  if (select count(*) from public.orders o
       where o.customer_user_id = v_uid and o.created_at > now() - interval '24 hours') >= 20 then
    raise exception 'too many orders today' using errcode = 'SB429';
  end if;
  if v_fulf = 'delivery' and not (v_shop.free_delivery_above is not null and v_subtotal >= v_shop.free_delivery_above) then
    v_fee := v_shop.delivery_fee;
  end if;
  v_total := v_subtotal + v_fee;
  if v_total > 50000 then
    raise exception 'check your order total' using errcode = 'SB427';
  end if;

  -- 9) address snapshot (delivery only)
  if v_fulf = 'delivery' then
    if p ? 'address_id' then
      select * into v_a from public.customer_addresses
       where id = (p ->> 'address_id')::uuid and user_id = v_uid and deleted_at is null;
      if not found then
        raise exception 'check the delivery address' using errcode = 'SB427';
      end if;
      v_addr := jsonb_build_object('name', v_a.name, 'phone', v_a.phone, 'line1', v_a.line1, 'line2', v_a.line2,
                                   'area', v_a.area, 'city', v_a.city, 'pincode', v_a.pincode, 'landmark', v_a.landmark);
    else
      v_e := p -> 'address';
      if jsonb_typeof(v_e) is distinct from 'object'
         or exists (select 1 from jsonb_object_keys(v_e) k
                     where k not in ('name', 'phone', 'line1', 'line2', 'area', 'city', 'pincode', 'landmark'))
         or char_length(btrim(coalesce(v_e ->> 'name', ''))) not between 1 and 100
         or public.normalize_phone(v_e ->> 'phone') is null
         or char_length(btrim(coalesce(v_e ->> 'line1', ''))) not between 1 and 200
         or char_length(btrim(coalesce(v_e ->> 'city', ''))) not between 1 and 100
         or coalesce(v_e ->> 'pincode', '') !~ '^[1-9][0-9]{5}$' then
        raise exception 'check the delivery address' using errcode = 'SB427';
      end if;
      v_addr := jsonb_build_object('name', btrim(v_e ->> 'name'), 'phone', public.normalize_phone(v_e ->> 'phone'),
        'line1', btrim(v_e ->> 'line1'), 'line2', nullif(btrim(coalesce(v_e ->> 'line2', '')), ''),
        'area', nullif(btrim(coalesce(v_e ->> 'area', '')), ''), 'city', btrim(v_e ->> 'city'),
        'pincode', v_e ->> 'pincode', 'landmark', nullif(btrim(coalesce(v_e ->> 'landmark', '')), ''));
    end if;
    if not (select dr.deliverable from app_private.delivery_rule(v_shop.owner_id, v_addr ->> 'pincode') dr) then
      raise exception 'we do not deliver to this pincode' using errcode = 'SB433';
    end if;
    v_fee := (select case when dr.free_above is not null and v_subtotal >= dr.free_above then 0 else dr.fee end
                from app_private.delivery_rule(v_shop.owner_id, v_addr ->> 'pincode') dr);
    v_total := v_subtotal + v_fee;
    if v_total > 50000 then
      raise exception 'check your order total' using errcode = 'SB427';
    end if;
    v_name := v_addr ->> 'name';
    v_phone := v_addr ->> 'phone';
  else
    v_name := v_prof.name;
    v_phone := v_prof.phone;
  end if;

  -- 10) write. The plan triggers judge the SHOP (row owner); a limit or ended plan reads as "closed" to the customer.
  begin
    insert into public.orders (owner_id, order_no, customer_name, customer_phone, order_date, due_date, notes, discount,
                               source, customer_user_id, fulfilment, delivery_address, delivery_fee,
                               confirmation_status, payment_method, idempotency_key, advance_due)
    values (v_shop.owner_id, app_private.next_order_no_for(v_shop.owner_id), v_name, v_phone,
            (now() at time zone 'Asia/Kolkata')::date, v_date, v_notes, 0,
            'customer', v_uid, v_fulf, v_addr, v_fee, 'pending', v_method, v_key,
            case when v_method = 'cod'
                 then app_private.advance_for(v_total, app_private.cod_advance_percent(v_shop.owner_id)) else 0 end)
    returning id into v_oid;

    insert into public.order_items (owner_id, order_id, variant_id, product_name, variant_name, unit_price, list_price,
                                    offer_label, cost_price, size_amount, size_unit, quantity, position)
    select v_shop.owner_id, v_oid, (l ->> 'variant_id')::uuid, l ->> 'product_name', l ->> 'variant_name',
           (l ->> 'unit_price')::numeric, (l ->> 'list_price')::numeric, l ->> 'offer_label',
           (l ->> 'cost_price')::numeric, (l ->> 'size_amount')::numeric, (l ->> 'size_unit')::public.size_unit,
           (l ->> 'quantity')::integer, (l ->> 'position')::integer
      from jsonb_array_elements(v_lines) l;
  exception when sqlstate 'SB411' then
    raise exception 'this shop cannot take orders right now' using errcode = 'SB420';
  end;

  perform public.record_order_version(v_oid, 'create', 'Customer order placed');
  insert into public.shop_customers (owner_id, customer_user_id, customer_name, customer_phone, order_count)
  values (v_shop.owner_id, v_uid, v_prof.name, v_prof.phone, 1)
  on conflict (owner_id, customer_user_id) do update
    set customer_name = excluded.customer_name, customer_phone = excluded.customer_phone,
        last_order_at = now(), order_count = public.shop_customers.order_count + 1;

  return app_private.place_order_result(v_oid);
end;
$function$

;

CREATE OR REPLACE FUNCTION app_private.storefront_catalog(p_slug text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  s public.shops;
begin
  select * into s from public.shops
   where lower(slug) = lower(coalesce(p_slug, '')) and is_published and deleted_at is null;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'categories', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'sort_order', c.sort_order)
                       order by c.sort_order, lower(c.name))
        from public.categories c
       where c.owner_id = s.owner_id and c.deleted_at is null), '[]'::jsonb),
    'products', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', p.id, 'category_id', p.category_id, 'name', p.name,
          'description', p.description, 'ingredients', p.ingredients, 'nutrition', p.nutrition,
          'allergens', to_jsonb(p.allergens), 'veg_type', p.veg_type, 'shelf_life', p.shelf_life,
          'is_available', (p.is_available and exists (select 1 from public.variants sv where sv.product_id = p.id and sv.owner_id = p.owner_id
                                                   and sv.deleted_at is null and sv.is_active
                                                   and coalesce(app_private.stock_left(sv.id), 1) > 0)), 'image_paths', to_jsonb(p.image_paths),
          'variants', (
            select coalesce(jsonb_agg(jsonb_build_object(
                'id', v.id, 'name', v.name, 'size_amount', v.size_amount, 'size_unit', v.size_unit,
                'price', v.price,
                'offer_price', case when public.effective_price(v) < v.price then v.offer_price end,
                'offer_label', case when public.effective_price(v) < v.price then v.offer_label end,
                'offer_ends_at', case when public.effective_price(v) < v.price then v.offer_ends_at end,
                'effective_price', public.effective_price(v), 'stock_left', app_private.stock_left(v.id)) order by v.sort_order, v.price), '[]'::jsonb)
              from public.variants v
             where v.product_id = p.id and v.owner_id = p.owner_id and v.deleted_at is null and v.is_active))
        order by p.sort_order, lower(p.name))
        from public.products p
       where p.owner_id = s.owner_id and p.deleted_at is null and p.is_active
         and exists (select 1 from public.variants v2
                      where v2.product_id = p.id and v2.owner_id = p.owner_id and v2.deleted_at is null and v2.is_active)), '[]'::jsonb)
  );
end;
$function$

;

CREATE OR REPLACE FUNCTION public.upsert_product(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_owner uuid := auth.uid();
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_variant jsonb;
  v_vid uuid;
  v_pos integer := 0;
  v_has_size boolean;
  v_amount numeric;
  v_unit public.size_unit;
  v_has_cat boolean := p ? 'category_id';
  v_cat uuid := nullif(p ->> 'category_id', '')::uuid;
begin
  if v_owner is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  if v_cat is not null
     and not exists (select 1 from public.categories where id = v_cat and deleted_at is null) then
    raise exception 'category not found' using errcode = 'P0002';
  end if;

  if v_id is null then
    insert into public.products (name, category_id, sort_order, is_active)
    values (
      btrim(p ->> 'name'),
      v_cat,
      coalesce((p ->> 'sort_order')::integer, 0),
      coalesce((p ->> 'is_active')::boolean, true)
    )
    returning id into v_id;
  else
    update public.products
       set name = btrim(p ->> 'name'),
           category_id = case when v_has_cat then v_cat else category_id end,
           sort_order = coalesce((p ->> 'sort_order')::integer, sort_order),
           is_active = coalesce((p ->> 'is_active')::boolean, is_active)
     where id = v_id and deleted_at is null;
    if not found then
      raise exception 'product not found' using errcode = 'P0002';
    end if;
  end if;

  for v_variant in select value from jsonb_array_elements(coalesce(p -> 'variants', '[]'::jsonb))
  loop
    v_vid := nullif(v_variant ->> 'id', '')::uuid;
    v_has_size := v_variant ? 'size_unit' or v_variant ? 'size_amount';
    v_amount := nullif(v_variant ->> 'size_amount', '')::numeric;
    if nullif(v_variant ->> 'size_unit', '') is not null
       and v_variant ->> 'size_unit' not in ('g', 'ml', 'pcs') then
      raise exception 'size unit must be g, ml or pcs' using errcode = '22023';
    end if;
    v_unit := nullif(v_variant ->> 'size_unit', '')::public.size_unit;
    if (v_amount is null) <> (v_unit is null) then
      raise exception 'a size needs both an amount and a unit' using errcode = '22023';
    end if;
    if v_amount is not null and v_amount <= 0 then
      raise exception 'size must be more than 0' using errcode = '22023';
    end if;

    if v_vid is null then
      insert into public.variants
        (product_id, name, price, cost_price, sort_order, is_active, size_amount, size_unit, stock_qty)
      values (
        v_id,
        btrim(v_variant ->> 'name'),
        (v_variant ->> 'price')::numeric,
        (v_variant ->> 'cost_price')::numeric,
        v_pos,
        coalesce((v_variant ->> 'is_active')::boolean, true),
        v_amount,
        v_unit,
        nullif(v_variant ->> 'stock_qty', '')::integer
      );
    else
      update public.variants
         set name = btrim(v_variant ->> 'name'),
             price = (v_variant ->> 'price')::numeric,
             cost_price = (v_variant ->> 'cost_price')::numeric,
             sort_order = v_pos,
             is_active = coalesce((v_variant ->> 'is_active')::boolean, is_active),
             size_amount = case when v_has_size then v_amount else size_amount end,
             size_unit = case when v_has_size then v_unit else size_unit end,
             stock_qty = case when v_variant ? 'stock_qty' then nullif(v_variant ->> 'stock_qty', '')::integer else stock_qty end,
             stock_set_at = case when v_variant ? 'stock_qty' then now() else stock_set_at end
       where id = v_vid and product_id = v_id and deleted_at is null;
      if not found then
        raise exception 'variant not found' using errcode = 'P0002';
      end if;
    end if;
    v_pos := v_pos + 1;
  end loop;

  return jsonb_build_object('id', v_id);
end;
$function$

;
