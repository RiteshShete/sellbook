-- What the shop sells: 'food', 'other' or 'both'. It only decides whether the owner app offers the food-only product
-- details (veg mark, ingredients, allergens, shelf life, nutrition). 'both' is the default, so nothing changes today.
-- Owner-side only: the public storefront JSON does not carry it. No grant or RLS change (shops are written only through update_shop).
alter table public.shops add column sells text not null default 'both'
  constraint shops_sells_ok check (sells in ('food', 'other', 'both'));

-- update_shop: the same function as before plus one allowed key, `sells`.
create or replace function app_private.update_shop(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := app_private.require_shop();
  v_allowed text[] := array['tagline', 'banner_text', 'city', 'fssai_no', 'delivery_note', 'closed_message', 'whatsapp',
                            'logo_path', 'accepts_orders', 'delivery_mode', 'delivery_fee', 'min_order',
                            'free_delivery_above', 'lead_time_hours', 'pay_upi', 'pay_cod', 'theme', 'sells'];
  v_bad text;
  v_row public.shops;
begin
  if jsonb_typeof(p) <> 'object' then
    raise exception 'invalid input' using errcode = 'SB427';
  end if;
  select k into v_bad from jsonb_object_keys(p) k where k <> all (v_allowed) limit 1;
  if v_bad is not null then
    raise exception 'unexpected field: %', v_bad using errcode = 'SB427';
  end if;
  if p ? 'logo_path' and nullif(p ->> 'logo_path', '') is not null
     and (p ->> 'logo_path' not like v_uid::text || '/%' or p ->> 'logo_path' like '%..%') then
    raise exception 'invalid picture' using errcode = 'SB427';
  end if;
  update public.shops s set
    tagline = case when p ? 'tagline' then nullif(btrim(p ->> 'tagline'), '') else tagline end,
    banner_text = case when p ? 'banner_text' then nullif(btrim(p ->> 'banner_text'), '') else banner_text end,
    city = case when p ? 'city' then nullif(btrim(p ->> 'city'), '') else city end,
    fssai_no = case when p ? 'fssai_no' then nullif(btrim(p ->> 'fssai_no'), '') else fssai_no end,
    delivery_note = case when p ? 'delivery_note' then nullif(btrim(p ->> 'delivery_note'), '') else delivery_note end,
    closed_message = case when p ? 'closed_message' then nullif(btrim(p ->> 'closed_message'), '') else closed_message end,
    whatsapp = case when p ? 'whatsapp' then public.normalize_phone(p ->> 'whatsapp') else whatsapp end,
    logo_path = case when p ? 'logo_path' then nullif(p ->> 'logo_path', '') else logo_path end,
    accepts_orders = coalesce((p ->> 'accepts_orders')::boolean, accepts_orders),
    delivery_mode = coalesce(p ->> 'delivery_mode', delivery_mode),
    delivery_fee = coalesce((p ->> 'delivery_fee')::numeric, delivery_fee),
    min_order = coalesce((p ->> 'min_order')::numeric, min_order),
    free_delivery_above = case when p ? 'free_delivery_above' then (p ->> 'free_delivery_above')::numeric
                               else free_delivery_above end,
    lead_time_hours = coalesce((p ->> 'lead_time_hours')::integer, lead_time_hours),
    pay_upi = coalesce((p ->> 'pay_upi')::boolean, pay_upi),
    pay_cod = coalesce((p ->> 'pay_cod')::boolean, pay_cod),
    theme = case when p ? 'theme' then (case when jsonb_typeof(p -> 'theme') = 'null' then null else p -> 'theme' end)
                 else theme end,
    sells = coalesce(p ->> 'sells', sells)
   where s.owner_id = v_uid
  returning * into v_row;
  return to_jsonb(v_row) - 'id' - 'owner_id' - 'deleted_at';
end;
$$;
