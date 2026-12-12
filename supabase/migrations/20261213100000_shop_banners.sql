-- Shop banners: pictures that roll across the top of the customer shop page. Each one can link to a product.
--
-- * The owner adds (max 5), changes the product link, removes. Writes go through functions (the table has SELECT only), so the
--   plan check, the 5-banner cap and "the product is mine" cannot be skipped by a direct REST call.
-- * The public page reads one function, `storefront_banners(slug)`: only banners of a PUBLISHED shop, and a link only while the
--   product is still on sale. Customers see no owner data.
-- * Pictures live in the public `catalog` bucket under `<owner>/banners/` (the existing owner-only upload policy covers it).
-- * Removing a banner is soft (`deleted_at`), like every other delete.

create table public.shop_banners (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.shops (owner_id) on delete cascade,
  image_path text not null check (char_length(image_path) between 5 and 300),
  product_id uuid null references public.products (id) on delete set null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  deleted_at timestamptz null
);
create index shop_banners_owner_idx on public.shop_banners (owner_id, sort_order, created_at) where deleted_at is null;

alter table public.shop_banners enable row level security;
create policy shop_banners_select_own on public.shop_banners for select to authenticated using (owner_id = auth.uid());
create policy block_customers on public.shop_banners as restrictive for all to authenticated
  using (not (select app_private.is_customer_only()))
  with check (not (select app_private.is_customer_only()));
revoke all on public.shop_banners from public, anon, authenticated;
grant select on public.shop_banners to authenticated;

-- ---------------------------------------------------------------------------
-- Owner: add, relink, remove
-- ---------------------------------------------------------------------------
create function app_private.add_banner(p_image_path text, p_product_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_id uuid;
begin
  if v_owner is null or not exists (select 1 from public.shops where owner_id = v_owner and deleted_at is null) then
    raise exception 'you need a shop to add banners' using errcode = 'SB420';
  end if;
  perform app_private.assert_within_plan('banner', v_owner); -- an ended plan is read-only
  -- Only a picture this shop uploaded for banners (the upload policy already confines each owner to their own folder).
  if p_image_path is null or p_image_path not like v_owner::text || '/banners/%' or p_image_path like '%..%' then
    raise exception 'that picture does not belong to this shop' using errcode = 'SB422';
  end if;
  if p_product_id is not null and not exists (
       select 1 from public.products where id = p_product_id and owner_id = v_owner and deleted_at is null) then
    raise exception 'that product is not in this shop' using errcode = 'SB422';
  end if;
  -- One at a time per shop, so two taps cannot both take the last place.
  perform pg_advisory_xact_lock(hashtextextended('sellbook:banners:' || v_owner::text, 0));
  if (select count(*) from public.shop_banners where owner_id = v_owner and deleted_at is null) >= 5 then
    raise exception 'you can show at most 5 banners: remove one first' using errcode = 'SB434';
  end if;
  insert into public.shop_banners (owner_id, image_path, product_id, sort_order)
  values (v_owner, p_image_path, p_product_id,
          coalesce((select max(sort_order) from public.shop_banners where owner_id = v_owner), 0) + 1)
  returning id into v_id;
  return v_id;
end;
$$;

create function app_private.set_banner_product(p_id uuid, p_product_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
begin
  if v_owner is null then
    raise exception 'sign in first' using errcode = 'SB420';
  end if;
  perform app_private.assert_within_plan('banner', v_owner);
  if p_product_id is not null and not exists (
       select 1 from public.products where id = p_product_id and owner_id = v_owner and deleted_at is null) then
    raise exception 'that product is not in this shop' using errcode = 'SB422';
  end if;
  update public.shop_banners set product_id = p_product_id
   where id = p_id and owner_id = v_owner and deleted_at is null;
  if not found then
    raise exception 'banner not found' using errcode = 'P0002';
  end if;
end;
$$;

-- Returns the picture path so the app can delete the file as well.
create function app_private.remove_banner(p_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_path text;
begin
  if v_owner is null then
    raise exception 'sign in first' using errcode = 'SB420';
  end if;
  perform app_private.assert_within_plan('banner', v_owner);
  update public.shop_banners set deleted_at = now()
   where id = p_id and owner_id = v_owner and deleted_at is null
   returning image_path into v_path;
  if v_path is null then
    raise exception 'banner not found' using errcode = 'P0002';
  end if;
  return v_path;
end;
$$;

-- ---------------------------------------------------------------------------
-- Public: what the customer shop shows
-- ---------------------------------------------------------------------------
create function app_private.storefront_banners(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', b.id, 'image_path', b.image_path, 'product_id', p.id, 'product_name', p.name)
         order by b.sort_order, b.created_at), '[]'::jsonb)
    from public.shops s
    join public.shop_banners b on b.owner_id = s.owner_id and b.deleted_at is null
    left join public.products p on p.id = b.product_id and p.owner_id = s.owner_id and p.deleted_at is null and p.is_active
   where lower(s.slug) = lower(coalesce(p_slug, '')) and s.is_published and s.deleted_at is null;
$$;

create function public.add_banner(p_image_path text, p_product_id uuid) returns uuid
  language sql security invoker set search_path = '' as $$ select app_private.add_banner(p_image_path, p_product_id); $$;
create function public.set_banner_product(p_id uuid, p_product_id uuid) returns void
  language sql security invoker set search_path = '' as $$ select app_private.set_banner_product(p_id, p_product_id); $$;
create function public.remove_banner(p_id uuid) returns text
  language sql security invoker set search_path = '' as $$ select app_private.remove_banner(p_id); $$;
create function public.storefront_banners(p_slug text) returns jsonb
  language sql stable security invoker set search_path = '' as $$ select app_private.storefront_banners(p_slug); $$;

revoke all on function
  app_private.add_banner(text, uuid), app_private.set_banner_product(uuid, uuid), app_private.remove_banner(uuid),
  app_private.storefront_banners(text),
  public.add_banner(text, uuid), public.set_banner_product(uuid, uuid), public.remove_banner(uuid),
  public.storefront_banners(text)
from public, anon, authenticated;
grant execute on function
  app_private.add_banner(text, uuid), app_private.set_banner_product(uuid, uuid), app_private.remove_banner(uuid),
  public.add_banner(text, uuid), public.set_banner_product(uuid, uuid), public.remove_banner(uuid)
to authenticated;
-- The public read is open to anyone (a signed-in customer browses the shop too), like storefront_catalog.
grant execute on function app_private.storefront_banners(text), public.storefront_banners(text) to anon, authenticated;
