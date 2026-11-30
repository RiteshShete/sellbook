-- Admin: how far each shop has got with set-up, so the platform admin can see who is stuck and message them.
-- Read-only, platform admin only. The flags mirror the owner's "Get set up" steps (they are derived from data, nothing is tracked).
create function public.admin_shop_progress()
returns table (
  owner_id uuid, pay_ok boolean, has_product boolean, has_whatsapp boolean, email_confirmed boolean,
  is_published boolean, orders_total integer, last_order_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app_private.is_platform_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select sh.owner_id,
           sh.pay_cod or (sh.pay_upi and coalesce(st.upi_id, '') <> '' and coalesce(st.payee_name, '') <> ''),
           exists (select 1 from public.products p
                    where p.owner_id = sh.owner_id and p.deleted_at is null and p.is_active and p.is_available
                      and exists (select 1 from public.variants v
                                   where v.product_id = p.id and v.deleted_at is null and v.is_active and v.price > 0)),
           sh.whatsapp is not null,
           (u.email is not null and u.email_confirmed_at is not null),
           sh.is_published,
           (select count(*)::integer from public.orders o where o.owner_id = sh.owner_id),
           (select max(o.created_at) from public.orders o where o.owner_id = sh.owner_id)
      from public.shops sh
      join auth.users u on u.id = sh.owner_id
      left join public.settings st on st.owner_id = sh.owner_id
     where sh.deleted_at is null
     order by u.created_at desc
     limit 200;
end;
$$;

revoke all on function public.admin_shop_progress() from public, anon;
grant execute on function public.admin_shop_progress() to authenticated;
