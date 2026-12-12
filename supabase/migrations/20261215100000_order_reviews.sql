-- Orders list pictures + star ratings for delivered orders.
--
-- * `customer_orders_list` now also returns, per order: the first three lines (name + first product picture), the unit count,
--   and the customer's own rating / review. Pictures are paths in the public `catalog` bucket (like the shop page).
-- * A customer rates a DELIVERED order of their own with 1-5 stars (free for every shop). A written review is a Pro-plan
--   feature of the SHOP: it is accepted only while the shop's plan is Pro and running. The check is keyed by the order's
--   owner, never by auth.uid() (inside a definer function auth.uid() is the customer).
-- * Writes go through `rate_order` only; the table has SELECT for the shop owner, nothing else. Customers never read it
--   directly (they get their own row through the list function). Deleting a customer account cascades to their rating.

create table public.order_reviews (
  order_id uuid primary key references public.orders (id) on delete cascade,
  owner_id uuid not null references public.shops (owner_id) on delete cascade,
  customer_user_id uuid not null references auth.users (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  review text null check (review is null or char_length(review) between 1 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index order_reviews_owner_idx on public.order_reviews (owner_id, created_at desc);

alter table public.order_reviews enable row level security;
create policy order_reviews_select_own on public.order_reviews for select to authenticated using (owner_id = auth.uid());
create policy block_customers on public.order_reviews as restrictive for all to authenticated
  using (not (select app_private.is_customer_only()))
  with check (not (select app_private.is_customer_only()));
revoke all on public.order_reviews from public, anon, authenticated;
grant select on public.order_reviews to authenticated;

-- Does this shop's plan include Pro features right now? (ended plans do not: they are read-only)
create function app_private.owner_has_pro(p_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select l.pro_features and now() < s.ends_at
      from public.subscriptions s
      join public.plan_limits l on l.tier = s.tier
     where s.owner_id = p_owner), false);
$$;

-- Customer: rate (and optionally review) one of my delivered orders. Calling again changes it.
create function app_private.rate_order(p_order_id uuid, p_rating integer, p_review text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_owner uuid;
  v_review text := nullif(btrim(coalesce(p_review, '')), '');
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select o.owner_id into v_owner
    from public.orders o
   where o.id = p_order_id and o.customer_user_id = v_uid and o.deleted_at is null;
  if v_owner is null then
    raise exception 'order not found' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.orders where id = p_order_id and status = 'delivered') then
    raise exception 'only a delivered order can be rated' using errcode = 'SB425';
  end if;
  if p_rating is null or p_rating not between 1 and 5 or char_length(coalesce(v_review, '')) > 1000 then
    raise exception 'check the rating and review' using errcode = 'SB427';
  end if;
  if v_review is not null and not app_private.owner_has_pro(v_owner) then
    raise exception 'this shop takes star ratings only' using errcode = 'SB435';
  end if;
  insert into public.order_reviews (order_id, owner_id, customer_user_id, rating, review)
  values (p_order_id, v_owner, v_uid, p_rating, v_review)
  on conflict (order_id) do update
    set rating = excluded.rating, review = excluded.review, updated_at = now();
end;
$$;

-- The list the customer sees: same fields as before plus pictures, unit count and the customer's own rating.
create or replace function app_private.customer_orders_list(p_slug text, p_limit integer default 20, p_before timestamptz default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  return coalesce((
    select jsonb_agg(x.j order by x.created_at desc)
      from (
        select o.created_at, jsonb_build_object(
                 'id', o.id, 'order_no', o.order_no, 'created_at', o.created_at, 'status', o.status,
                 'confirmation_status', o.confirmation_status, 'payment_status', o.payment_status,
                 'payment_claim_status', o.payment_claim_status, 'total', o.total,
                 'item_count', (select coalesce(sum(i.quantity), 0)::integer from public.order_items i where i.order_id = o.id),
                 'items', coalesce((
                    select jsonb_agg(jsonb_build_object('name', t.product_name, 'image', t.image) order by t.position, t.id)
                      from (select i.id, i.position, i.product_name, pr.image_paths[1] as image
                              from public.order_items i
                              left join public.variants v on v.id = i.variant_id
                              left join public.products pr on pr.id = v.product_id
                             where i.order_id = o.id
                             order by i.position, i.id
                             limit 3) t), '[]'::jsonb),
                 'rating', r.rating, 'review', r.review,
                 'can_write_review', app_private.owner_has_pro(o.owner_id)) as j
          from public.orders o
          join public.shops s on s.owner_id = o.owner_id and lower(s.slug) = lower(coalesce(p_slug, ''))
          left join public.order_reviews r on r.order_id = o.id
         where o.customer_user_id = v_uid and o.deleted_at is null
           and (p_before is null or o.created_at < p_before)
         order by o.created_at desc
         limit least(greatest(coalesce(p_limit, 20), 1), 50)) x), '[]'::jsonb);
end;
$$;

create function public.rate_order(p_order_id uuid, p_rating integer, p_review text) returns void
  language sql security invoker set search_path = '' as $$ select app_private.rate_order(p_order_id, p_rating, p_review); $$;

revoke all on function app_private.owner_has_pro(uuid), app_private.rate_order(uuid, integer, text), public.rate_order(uuid, integer, text)
  from public, anon, authenticated;
grant execute on function app_private.rate_order(uuid, integer, text), public.rate_order(uuid, integer, text) to authenticated;
