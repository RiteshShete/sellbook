-- DPDP (data protection) code part 1:
--  1) A platform admin can ERASE a customer account that asked for it. The shop keeps the order for its books but no
--     longer knows who it was (name, phone, delivery address gone, account and saved addresses deleted).
--  2) deletion_log: when a request came in and when it was done (no personal data), to show the Board it was timely.
--  3) consent_log: who accepted which Terms version and when, for owners and customers alike.
-- Owner accounts are NOT erased by this: they own bills and pictures in Storage, which SQL cannot delete.
-- They stay a manual job (docs/ACCOUNT_ERASURE.md); the list below shows them so they are not forgotten.

-- 1) An erased customer's order keeps its place in the shop's books.
alter table public.orders add column customer_erased_at timestamptz null;
alter table public.orders drop constraint orders_customer_fields;
alter table public.orders add constraint orders_customer_fields check (
  source <> 'customer'
  or (fulfilment is not null and payment_method is not null
      and (customer_user_id is not null or customer_erased_at is not null)));

-- 2) Log of finished erasures. No personal data at all.
create table public.deletion_log (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('customer', 'owner')),
  requested_at timestamptz not null,
  done_at timestamptz not null default now()
);
alter table public.deletion_log enable row level security;
revoke all on public.deletion_log from anon, authenticated; -- written only by admin_process_deletion()

-- 3) Consent log.
create table public.consent_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  terms_version text not null,
  accepted_at timestamptz not null default now()
);
create index consent_log_user_idx on public.consent_log (user_id);
alter table public.consent_log enable row level security;
revoke all on public.consent_log from anon, authenticated;
grant select on public.consent_log to authenticated;
create policy consent_log_select_own on public.consent_log for select to authenticated
  using (user_id = (select auth.uid()));

-- Owners who already accepted: copy what the plan row recorded.
insert into public.consent_log (user_id, terms_version, accepted_at)
select owner_id, terms_version, terms_accepted_at from public.subscriptions
 where terms_version is not null and terms_accepted_at is not null;

-- Every new account (owner or customer) sends the accepted version with the sign-up.
create function app_private.log_consent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if nullif(new.raw_user_meta_data ->> 'terms_version', '') is not null then
    insert into public.consent_log (user_id, terms_version) values (new.id, new.raw_user_meta_data ->> 'terms_version');
  end if;
  return new;
end;
$$;
create trigger sellbook_log_consent after insert on auth.users
  for each row execute function app_private.log_consent();

-- 4) Admin: who asked to be deleted, and the erasure of a customer.
create function app_private.admin_deletion_requests()
returns table (user_id uuid, requested_at timestamptz, kind text, contact text, shop_name text)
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
    select r.user_id, r.requested_at,
           case when exists (select 1 from public.customer_profiles c where c.user_id = r.user_id)
                 and not exists (select 1 from public.shops s where s.owner_id = r.user_id)
                then 'customer' else 'owner' end,
           coalesce(u.email, u.phone)::text,
           (select st.shop_name from public.settings st where st.owner_id = r.user_id)
      from public.account_deletion_requests r
      join auth.users u on u.id = r.user_id
     order by r.requested_at;
end;
$$;

create function app_private.admin_process_deletion(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_requested timestamptz;
begin
  if not app_private.is_platform_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select requested_at into v_requested from public.account_deletion_requests where user_id = p_user;
  if not found then
    raise exception 'there is no deletion request for this account' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.customer_profiles where user_id = p_user)
     or exists (select 1 from public.shops where owner_id = p_user) then
    raise exception 'only customer accounts are erased here; shop accounts are erased by hand' using errcode = '22023';
  end if;

  -- The plan guard on orders judges the signed-in user; from here this is a system write, not the admin's.
  perform set_config('request.jwt.claims', '{}', true);
  perform set_config('request.jwt.claim.sub', '', true);

  update public.orders
     set customer_name = 'Deleted customer', customer_phone = null, delivery_address = null,
         customer_user_id = null, customer_erased_at = now()
   where customer_user_id = p_user;
  insert into public.deletion_log (kind, requested_at) values ('customer', v_requested);
  -- Cascades: profile, saved addresses, the shop's customer-list entry, the request row, consent log.
  delete from auth.users where id = p_user;
end;
$$;

create function public.admin_deletion_requests()
returns table (user_id uuid, requested_at timestamptz, kind text, contact text, shop_name text)
language sql security invoker set search_path = ''
as $$ select * from app_private.admin_deletion_requests(); $$;
create function public.admin_process_deletion(p_user uuid) returns void language sql security invoker set search_path = ''
  as $$ select app_private.admin_process_deletion(p_user); $$;

revoke all on function public.admin_deletion_requests(), public.admin_process_deletion(uuid) from public, anon;
grant execute on function public.admin_deletion_requests(), public.admin_process_deletion(uuid) to authenticated;
-- The public wrappers run as the caller and reach the bodies in app_private; each body checks is_platform_admin() itself.
grant execute on function app_private.admin_deletion_requests(), app_private.admin_process_deletion(uuid) to authenticated;
