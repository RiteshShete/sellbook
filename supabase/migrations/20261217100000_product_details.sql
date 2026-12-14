-- Product "Details" (label + value rows) and made-to-order lead time (owner request, 14 Dec 2026).
-- For shops that are not food: clothing (Fabric: Cotton), jewellery (Material), cosmetics (Skin type), art (Size of the work).
-- details = up to 8 rows, label up to 30 characters, value up to 200; lead_time_days = "made to order, ready in N days" (display only:
-- it does not change the shop's lead_time_hours rule for the requested date). Written by the owner like the other online details
-- (a direct update of the products row, RLS as before).
-- A trigger (not a CHECK that calls a function): a function used by a CHECK must be executable by the writing role, a trigger
-- function does not need that grant (same pattern as product_images_guard).
create function app_private.product_details_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if jsonb_typeof(new.details) <> 'array' or jsonb_array_length(new.details) > 8
     or exists (
       select 1 from jsonb_array_elements(new.details) e
        where jsonb_typeof(e) <> 'object'
           or (select count(*) from jsonb_object_keys(e)) <> 2
           or jsonb_typeof(e -> 'label') is distinct from 'string' or jsonb_typeof(e -> 'value') is distinct from 'string'
           or char_length(btrim(e ->> 'label')) not between 1 and 30
           or char_length(btrim(e ->> 'value')) not between 1 and 200) then
    raise exception 'details: up to 8 rows, each a label (1-30 characters) and a value (1-200)' using errcode = '23514';
  end if;
  return new;
end;
$$;
alter table public.products
  add column details jsonb not null default '[]'::jsonb,
  add column lead_time_days integer null check (lead_time_days between 1 and 90);
create trigger products_details_guard before insert or update of details on public.products
  for each row execute function app_private.product_details_guard();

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
          'details', p.details, 'lead_time_days', p.lead_time_days,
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
