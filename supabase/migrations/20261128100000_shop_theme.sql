-- Shop look: each shop may pick 8 colours, a light or dark mode and two fonts for its public pages.
-- One nullable column (null = the standard look). The shape is validated by a CHECK; the browser checks contrast.
-- No grant or RLS change: owners already write shops only through update_shop, and the public reads only storefront_shop.

-- The allowed theme: { mode, colors: {8 hex colours}, fonts: {primary, secondary} } and nothing else.
-- Font ids are the same ten as src/lib/shopTheme.ts (a test compares the two lists).
-- coalesce(..., false): a CHECK also passes on NULL, so any missing part must count as "not ok".
create function app_private.theme_ok(t jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  -- CASE, not a chain of ANDs: it guarantees the shape is checked before jsonb_object_keys runs on it
  -- (that function raises an error on anything that is not an object).
  select coalesce(
    case
      when jsonb_typeof(t) is distinct from 'object' then false
      when jsonb_typeof(t -> 'colors') is distinct from 'object' then false
      when jsonb_typeof(t -> 'fonts') is distinct from 'object' then false
      else
        (select bool_and(k in ('mode', 'colors', 'fonts')) from jsonb_object_keys(t) k)
        and (t ->> 'mode') in ('light', 'dark')
        and (select count(*) from jsonb_object_keys(t -> 'colors')) = 8
        and (select bool_and(k in ('background', 'card', 'text', 'muted', 'border', 'primary', 'on_primary', 'accent')
                             and (t -> 'colors' ->> k) ~ '^#[0-9a-fA-F]{6}$')
               from jsonb_object_keys(t -> 'colors') k)
        and (select count(*) from jsonb_object_keys(t -> 'fonts')) = 2
        and (t -> 'fonts' ->> 'primary') = any (array['hanken', 'inter', 'poppins', 'dm-sans', 'montserrat', 'nunito',
                                                      'playfair', 'lora', 'merriweather', 'mukta'])
        and (t -> 'fonts' ->> 'secondary') = any (array['hanken', 'inter', 'poppins', 'dm-sans', 'montserrat', 'nunito',
                                                        'playfair', 'lora', 'merriweather', 'mukta'])
    end,
    false);
$$;
-- Like the other app_private helpers: nobody calls it through the API (the CHECK runs it inside the database).
revoke all on function app_private.theme_ok(jsonb) from public, anon;

alter table public.shops add column theme jsonb null
  constraint shops_theme_ok check (theme is null or app_private.theme_ok(theme));

-- update_shop: the same function as before plus one allowed key, `theme` (a JSON null puts the standard look back).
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
                            'free_delivery_above', 'lead_time_hours', 'pay_upi', 'pay_cod', 'theme'];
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
                 else theme end
   where s.owner_id = v_uid
  returning * into v_row;
  return to_jsonb(v_row) - 'id' - 'owner_id' - 'deleted_at';
end;
$$;

-- storefront_shop: the same public JSON as before; `theme` is added only for a shop that has one, so every other
-- shop returns exactly what it returned yesterday.
create or replace function app_private.storefront_shop(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  s public.shops;
  st public.settings;
  v_plan record;
begin
  select * into s from public.shops
   where lower(slug) = lower(coalesce(p_slug, '')) and is_published and deleted_at is null;
  if not found then
    return null;
  end if;
  select * into st from public.settings where owner_id = s.owner_id;
  select * into v_plan from app_private.plan_state(s.owner_id);
  return jsonb_build_object(
    'slug', s.slug,
    'name', coalesce(st.shop_name, ''),
    'tagline', s.tagline,
    'banner_text', s.banner_text,
    'logo_path', s.logo_path,
    'whatsapp', s.whatsapp,
    'city', s.city,
    'fssai_no', s.fssai_no,
    -- a shop whose plan has ended looks "closed" to customers (they never see plan details)
    'accepts_orders', s.accepts_orders and coalesce(v_plan.status in ('trial', 'active'), false),
    'closed_message', s.closed_message,
    'delivery_mode', s.delivery_mode,
    'delivery_fee', s.delivery_fee,
    'free_delivery_above', s.free_delivery_above,
    'min_order', s.min_order,
    'lead_time_hours', s.lead_time_hours,
    'delivery_note', s.delivery_note,
    'pay_upi', s.pay_upi and app_private.valid_vpa(st.upi_id) and coalesce(btrim(st.payee_name), '') <> '',
    'pay_cod', s.pay_cod,
    'pickup_address', case when s.delivery_mode in ('pickup', 'both') then nullif(btrim(st.shop_address), '') end,
    'earliest_date', ((now() + make_interval(hours => s.lead_time_hours)) at time zone 'Asia/Kolkata')::date
  ) || case when s.theme is null then '{}'::jsonb else jsonb_build_object('theme', s.theme) end;
end;
$$;
