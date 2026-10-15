-- Reporting Module (report Table 1.2, FR-A4). Each function checks the caller's role and
-- returns one jsonb document. Dates are Malaysian calendar dates (Asia/Kuching).
-- Revenue/spend counts orders the supplier accepted: Processing, Shipped or Delivered.

create function public.in_range(p_ts timestamptz, p_from date, p_to date) returns boolean
language sql immutable as $$
  select (p_ts at time zone 'Asia/Kuching')::date between coalesce(p_from, '-infinity'::date) and coalesce(p_to, 'infinity'::date)
$$;

-- Hours from Pending to p_status, averaged over the given orders; null when none reached it.
create function public.avg_hours_to(p_order_ids bigint[], p_status text) returns numeric
language sql stable security definer set search_path = public as $$
  select round(avg(extract(epoch from (b.changed_at - a.changed_at)) / 3600)::numeric, 1)
  from public.order_status_history a
  join public.order_status_history b on b.order_id = a.order_id and b.status = p_status
  where a.status = 'Pending' and a.order_id = any (p_order_ids)
$$;

-- Share of delivered orders confirmed on or before their scheduled delivery date.
create function public.on_time_rate(p_order_ids bigint[]) returns numeric
language sql stable security definer set search_path = public as $$
  select case when count(*) = 0 then null
              else round(count(*) filter (where (h.changed_at at time zone 'Asia/Kuching')::date <= o.delivery_date)::numeric / count(*), 3) end
  from public.orders o
  join public.order_status_history h on h.order_id = o.order_id and h.status = 'Delivered'
  where o.order_id = any (p_order_ids) and o.order_status = 'Delivered' and o.delivery_date is not null
$$;

create function public.report_admin(p_from date default null, p_to date default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_all bigint[];
  v_counted bigint[];
  r jsonb;
begin
  if not public.is_admin() then raise exception 'Only administrators can view platform reports'; end if;
  select coalesce(array_agg(order_id), '{}'),
         coalesce(array_agg(order_id) filter (where order_status in ('Processing', 'Shipped', 'Delivered')), '{}')
    into v_all, v_counted
  from public.orders where public.in_range(order_date, p_from, p_to);

  select jsonb_build_object(
    'total_orders', cardinality(v_all),
    'sales_by_month', (select coalesce(jsonb_agg(jsonb_build_object('month', m, 'value', v, 'orders', n) order by m), '[]')
      from (select to_char(order_date at time zone 'Asia/Kuching', 'YYYY-MM') m, sum(total_amount) v, count(*) n
            from public.orders where order_id = any (v_counted) group by 1) s),
    'orders_by_status', (select coalesce(jsonb_agg(jsonb_build_object('status', order_status, 'count', n) order by order_status), '[]')
      from (select order_status, count(*) n from public.orders where order_id = any (v_all) group by 1) s),
    'top_materials', (select coalesce(jsonb_agg(jsonb_build_object('name', material_name, 'quantity', q, 'revenue', v) order by v desc), '[]')
      from (select material_name, sum(quantity) q, sum(subtotal) v from public.order_items
            where order_id = any (v_counted) group by 1 order by 3 desc limit 5) s),
    'top_suppliers', (select coalesce(jsonb_agg(jsonb_build_object('company', company, 'revenue', v, 'orders', n, 'avg_rating', rating) order by v desc), '[]')
      from (select o.supplier_company company, sum(o.total_amount) v, count(*) n, max(s.avg_rating) rating
            from public.orders o join public.suppliers s on s.supplier_id = o.supplier_id
            where o.order_id = any (v_counted) group by o.supplier_id, o.supplier_company order by 2 desc limit 5) s),
    'demand_by_category', (select coalesce(jsonb_agg(jsonb_build_object('category', category, 'quantity', q, 'value', v) order by v desc), '[]')
      from (select coalesce(m.category, 'Other') category, sum(oi.quantity) q, sum(oi.subtotal) v
            from public.order_items oi left join public.materials m on m.material_id = oi.material_id
            where oi.order_id = any (v_counted) group by 1) s),
    'regional', (select coalesce(jsonb_agg(jsonb_build_object('district', district, 'demand_value', coalesce(d, 0), 'listed_materials', coalesce(l, 0)) order by coalesce(d, 0) desc, district), '[]')
      from (select coalesce(dm.district, ls.district) district, dm.d, ls.l
            from (select coalesce(p.district, 'Unknown') district, sum(o.total_amount) d
                  from public.orders o join public.projects p on p.project_id = o.project_id
                  where o.order_id = any (v_counted) group by 1) dm
            full join (select coalesce(s.district, 'Unknown') district, count(*) l
                       from public.materials m join public.suppliers s on s.supplier_id = m.supplier_id
                       where m.is_active and public.is_listable_supplier(m.supplier_id) group by 1) ls
              on ls.district = dm.district) s),
    'avg_hours_to_accept', public.avg_hours_to(v_all, 'Processing'),
    'avg_hours_to_deliver', public.avg_hours_to(v_all, 'Delivered'),
    'on_time_rate', public.on_time_rate(v_all),
    'ssm', (select jsonb_build_object(
      'not_submitted', count(*) filter (where verify_status = 'Not Submitted'),
      'pending', count(*) filter (where verify_status = 'Pending'),
      'verified', count(*) filter (where verify_status = 'Verified'),
      'rejected', count(*) filter (where verify_status = 'Rejected')) from public.suppliers),
    'users', (select jsonb_build_object(
      'active', count(*) filter (where status = 'Active'), 'suspended', count(*) filter (where status = 'Suspended'),
      'suppliers', count(*) filter (where role = 'supplier'), 'contractors', count(*) filter (where role = 'contractor')) from public.users)
  ) into r;
  return r;
end;
$$;

create function public.report_supplier(p_from date default null, p_to date default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_all bigint[];
  v_counted bigint[];
  r jsonb;
begin
  if public.auth_role() is distinct from 'supplier' then raise exception 'Only suppliers can view supplier reports'; end if;
  select coalesce(array_agg(order_id), '{}'),
         coalesce(array_agg(order_id) filter (where order_status in ('Processing', 'Shipped', 'Delivered')), '{}')
    into v_all, v_counted
  from public.orders where supplier_id = v_uid and public.in_range(order_date, p_from, p_to);

  select jsonb_build_object(
    'total_orders', cardinality(v_all),
    'total_revenue', (select coalesce(sum(total_amount), 0) from public.orders where order_id = any (v_counted)),
    'revenue_by_month', (select coalesce(jsonb_agg(jsonb_build_object('month', m, 'value', v, 'orders', n) order by m), '[]')
      from (select to_char(order_date at time zone 'Asia/Kuching', 'YYYY-MM') m, sum(total_amount) v, count(*) n
            from public.orders where order_id = any (v_counted) group by 1) s),
    'orders_by_status', (select coalesce(jsonb_agg(jsonb_build_object('status', order_status, 'count', n) order by order_status), '[]')
      from (select order_status, count(*) n from public.orders where order_id = any (v_all) group by 1) s),
    'top_materials', (select coalesce(jsonb_agg(jsonb_build_object('name', material_name, 'quantity', q, 'revenue', v) order by v desc), '[]')
      from (select material_name, sum(quantity) q, sum(subtotal) v from public.order_items
            where order_id = any (v_counted) group by 1 order by 3 desc limit 5) s),
    'low_stock', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'stock', stock_level, 'min_stock', min_stock, 'uom', uom) order by stock_level), '[]')
      from public.materials where supplier_id = v_uid and is_active and stock_level <= min_stock),
    'avg_rating', (select avg_rating from public.suppliers where supplier_id = v_uid),
    'rating_count', (select count(*) from public.ratings where supplier_id = v_uid),
    'avg_hours_to_accept', public.avg_hours_to(v_all, 'Processing'),
    'on_time_rate', public.on_time_rate(v_all)
  ) into r;
  return r;
end;
$$;

create function public.report_contractor(p_from date default null, p_to date default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_all bigint[];
  v_counted bigint[];
  r jsonb;
begin
  if public.auth_role() is distinct from 'contractor' then raise exception 'Only contractors can view contractor reports'; end if;
  select coalesce(array_agg(order_id), '{}'),
         coalesce(array_agg(order_id) filter (where order_status in ('Processing', 'Shipped', 'Delivered')), '{}')
    into v_all, v_counted
  from public.orders where contractor_id = v_uid and public.in_range(order_date, p_from, p_to);

  select jsonb_build_object(
    'total_orders', cardinality(v_all),
    'total_spend', (select coalesce(sum(total_amount), 0) from public.orders where order_id = any (v_counted)),
    'spend_by_project', (select coalesce(jsonb_agg(jsonb_build_object('project', p.project_name, 'budget', p.budget,
        'spent', coalesce((select sum(o.total_amount) from public.orders o where o.project_id = p.project_id and o.order_id = any (v_counted)), 0))
        order by p.is_default desc, p.project_id), '[]')
      from public.projects p where p.contractor_id = v_uid),
    'spend_by_category', (select coalesce(jsonb_agg(jsonb_build_object('category', category, 'value', v) order by v desc), '[]')
      from (select coalesce(m.category, 'Other') category, sum(oi.subtotal) v
            from public.order_items oi left join public.materials m on m.material_id = oi.material_id
            where oi.order_id = any (v_counted) group by 1) s),
    'spend_by_month', (select coalesce(jsonb_agg(jsonb_build_object('month', m, 'value', v, 'orders', n) order by m), '[]')
      from (select to_char(order_date at time zone 'Asia/Kuching', 'YYYY-MM') m, sum(total_amount) v, count(*) n
            from public.orders where order_id = any (v_counted) group by 1) s),
    'orders_by_status', (select coalesce(jsonb_agg(jsonb_build_object('status', order_status, 'count', n) order by order_status), '[]')
      from (select order_status, count(*) n from public.orders where order_id = any (v_all) group by 1) s)
  ) into r;
  return r;
end;
$$;

-- For the login page: counts only, no names. The one report callable without signing in.
create function public.public_stats() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'verified_suppliers', (select count(*) from public.suppliers s where public.is_listable_supplier(s.supplier_id)),
    'delivered_value', (select coalesce(sum(total_amount), 0) from public.orders where order_status = 'Delivered'),
    'on_time_rate', public.on_time_rate((select coalesce(array_agg(order_id), '{}') from public.orders)))
$$;

do $$
declare f text;
begin
  foreach f in array array['avg_hours_to(bigint[], text)', 'on_time_rate(bigint[])'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['report_admin(date, date)', 'report_supplier(date, date)', 'report_contractor(date, date)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  execute 'grant execute on function public.public_stats() to anon, authenticated';
end;
$$;
