-- V2 Stage 2: suppliers share only what they choose.
-- 1. SSM verification becomes an optional "Verified" badge: any active supplier can trade with the
--    contractors in their network. 2. A material's price is optional ("Price on request"): it can
--    only be bought through a quote.

-- 1. Listable = active (and, for a contractor, linked). Verification no longer gates trading.
create or replace function public.is_listable_supplier(p_supplier_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.suppliers s join public.users u on u.user_id = s.supplier_id
    where s.supplier_id = p_supplier_id and u.status = 'Active')
  and (public.auth_role() is distinct from 'contractor' or exists (
    select 1 from public.supplier_links l
    where l.supplier_id = p_supplier_id and l.contractor_id = auth.uid() and l.status = 'accepted'))
$$;

-- The directory says whether the supplier is verified, so the app can show the badge. The SSM
-- number is only shown once it has been checked.
create or replace view public.supplier_directory with (security_invoker = false) as
  select s.supplier_id, s.company_name, s.district, s.lat, s.lng, s.avg_rating,
         (select count(*) from public.ratings r where r.supplier_id = s.supplier_id)::int as rating_count,
         u.phone_number, case when s.verify_status = 'Verified' then s.ssm_number end as ssm_number,
         s.category, s.flat_delivery_fee, s.verify_status = 'Verified' as ssm_verified
  from public.suppliers s join public.users u on u.user_id = s.supplier_id
  where public.is_listable_supplier(s.supplier_id);

-- The public figure still counts verified suppliers only.
create or replace function public.public_stats() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'verified_suppliers', (select count(*) from public.suppliers s join public.users u on u.user_id = s.supplier_id
                           where s.verify_status = 'Verified' and u.status = 'Active'),
    'delivered_value', (select coalesce(sum(total_amount), 0) from public.orders where order_status = 'Delivered'),
    'on_time_rate', public.on_time_rate((select coalesce(array_agg(order_id), '{}') from public.orders)))
$$;

-- 2. Price on request: no price stored. The existing check (unit_price > 0) still applies to prices given.
alter table public.materials alter column unit_price drop not null;

-- place_order copies the listed price into each order line; a material without one has to be quoted.
create function public.require_listed_price() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.price_at_purchase is null then
    raise exception '%: this material is price on request. Request a quote for it instead.', new.material_name;
  end if;
  return new;
end;
$$;
create trigger order_items_require_price before insert on public.order_items
  for each row execute function public.require_listed_price();
