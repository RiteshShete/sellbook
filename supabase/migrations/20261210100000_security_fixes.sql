-- Security review fixes (10 Dec 2026, docs/SECURITY_REVIEW_2026-12-10.md). Three separate fixes, one migration.
--
-- F1  A child row must belong to the same shop as its parent. The RLS insert policies only check owner_id = auth.uid(), and a
--     foreign-key check ignores RLS, so a shop could insert a variant under ANOTHER shop's product (it then showed on that shop's
--     public page, could not be seen or deleted by that shop, and used up its 25-variants-per-product limit). The same gap existed for
--     order_items, bills and order_versions against orders. A before-trigger now refuses a child whose owner differs from its parent's.
--     The public catalogue also reads variants by the product's owner.
-- F2  The `assets` bucket (logo, QR) had no plan check on upload, so any account could fill the shared storage. It now uses the same
--     check as bills (a running plan, room under the cap), and assets count toward the plan's storage cap.
-- F3  A shop's push address can only be a real browser push service. Before, any https address was accepted and the push Edge Function
--     then sent a request to it. NOT VALID: rows saved earlier are left alone (the Edge Function filters them when sending).

-- ---------------------------------------------------------------------------
-- F1) Same owner as the parent
-- ---------------------------------------------------------------------------
create function app_private.assert_same_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_parent_owner uuid;
begin
  -- Definer on purpose: the lookup must see the parent whatever the caller's RLS shows, so "not mine" and "not there" both fail.
  if tg_table_name = 'variants' then
    select owner_id into v_parent_owner from public.products where id = new.product_id;
  else
    select owner_id into v_parent_owner from public.orders where id = new.order_id;
  end if;
  if v_parent_owner is distinct from new.owner_id then
    raise exception 'this row and its parent belong to different shops' using errcode = '23503';
  end if;
  return new;
end;
$$;
revoke all on function app_private.assert_same_owner() from public, anon, authenticated;

create trigger variants_same_owner before insert or update of product_id, owner_id on public.variants
  for each row execute function app_private.assert_same_owner();
create trigger order_items_same_owner before insert or update of order_id, owner_id on public.order_items
  for each row execute function app_private.assert_same_owner();
create trigger bills_same_owner before insert or update of order_id, owner_id on public.bills
  for each row execute function app_private.assert_same_owner();
create trigger order_versions_same_owner before insert or update of order_id, owner_id on public.order_versions
  for each row execute function app_private.assert_same_owner();

-- The public catalogue: only the product's own shop's variants (patched in place, like the earlier storefront migrations did).
do $$
declare
  v_def text := replace(pg_get_functiondef('app_private.storefront_catalog(text)'::regprocedure), E'\r', '');
  v_new text;
begin
  v_new := replace(v_def,
    'where v.product_id = p.id and v.deleted_at is null and v.is_active',
    'where v.product_id = p.id and v.owner_id = p.owner_id and v.deleted_at is null and v.is_active');
  v_new := replace(v_new,
    'where v2.product_id = p.id and v2.deleted_at is null and v2.is_active',
    'where v2.product_id = p.id and v2.owner_id = p.owner_id and v2.deleted_at is null and v2.is_active');
  if v_new = v_def or position('v.owner_id = p.owner_id' in v_new) = 0 or position('v2.owner_id = p.owner_id' in v_new) = 0 then
    raise exception 'storefront_catalog: patch target not found';
  end if;
  execute v_new;
end;
$$;

-- ---------------------------------------------------------------------------
-- F2) Assets: same upload rule as bills, and they count toward the cap
-- ---------------------------------------------------------------------------
create or replace function app_private.bill_storage_used()
returns bigint
language sql
stable
security invoker
set search_path = ''
as $$
  -- bills, catalog pictures AND assets (logo, QR) share the plan's storage cap (the name is historical)
  select coalesce(sum((o.metadata ->> 'size')::bigint), 0)::bigint
    from storage.objects o
   where o.bucket_id in ('bills', 'catalog', 'assets')
     and (storage.foldername(o.name))[1] = (select auth.uid())::text;
$$;

drop policy "owner can upload own assets" on storage.objects;
create policy "owner can upload own assets" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'assets'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and app_private.bill_upload_allowed()
  );

-- ---------------------------------------------------------------------------
-- F3) Push addresses: browser push services only
-- ---------------------------------------------------------------------------
-- Same list as supabase/functions/push-owner/payload.ts (isPushEndpoint): Chrome/Edge/Opera/Brave/Samsung (FCM), Firefox, Safari, Windows.
-- The host must be followed directly by "/", so a port, user name or "@" trick cannot slip through.
alter table public.push_subscriptions
  add constraint push_subscriptions_known_host check (
    endpoint ~* '^https://(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/'
  ) not valid;
