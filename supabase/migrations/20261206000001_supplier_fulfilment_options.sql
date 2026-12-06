-- V2 Stage 5 (evaluation feedback): the supplier says whether they deliver, offer self-pickup, or both.
-- Checkout lets the contractor choose per supplier, and place_order refuses an option the supplier doesn't offer.

alter table public.suppliers add column fulfilment_options text not null default 'Both'
  check (fulfilment_options in ('Both', 'Delivery', 'Pickup'));

create or replace view public.supplier_directory with (security_invoker = false) as
  select s.supplier_id, s.company_name, s.district, s.lat, s.lng, s.avg_rating,
         (select count(*) from public.ratings r where r.supplier_id = s.supplier_id)::int as rating_count,
         u.phone_number, case when s.verify_status = 'Verified' then s.ssm_number end as ssm_number,
         s.category, s.flat_delivery_fee, s.verify_status = 'Verified' as ssm_verified, s.fulfilment_options
  from public.suppliers s join public.users u on u.user_id = s.supplier_id
  where public.is_listable_supplier(s.supplier_id);

-- p_pickup_suppliers: the suppliers the contractor will collect from; every other supplier delivers.
-- When it is null, p_fulfilment applies to every supplier (the Stage 4 behaviour).
drop function public.place_order(bigint, text, text, text, jsonb, text);
create function public.place_order(p_project_id bigint, p_delivery_address text, p_payment_method text,
                                   p_po_number text, p_items jsonb, p_fulfilment text default 'Delivery',
                                   p_pickup_suppliers uuid[] default null)
returns table (procurement_id bigint, order_ids bigint[])
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_line record;
  v_supplier uuid;
  v_choice text;
  v_offers text;
  v_company text;
  v_proc bigint;
  v_order bigint;
  v_ids bigint[] := '{}';
  v_count int;
  v_index int := 0;
begin
  if public.auth_role() is distinct from 'contractor' or not public.is_active_user() then
    raise exception 'Only an active contractor can place orders';
  end if;
  if p_payment_method is null or p_payment_method not in ('Online Banking', 'Bank Transfer', 'Credit Terms (30 days)') then
    raise exception 'Choose a payment method';
  end if;
  if p_fulfilment is null or p_fulfilment not in ('Delivery', 'Pickup') then raise exception 'Choose delivery or self-pickup'; end if;
  if coalesce(trim(p_po_number), '') = '' then raise exception 'Enter a purchase order number'; end if;
  if coalesce(trim(p_delivery_address), '') = '' then raise exception 'Enter a delivery address'; end if;
  if char_length(trim(p_po_number)) > 50 then raise exception 'PO number can be at most 50 characters'; end if;
  if char_length(trim(p_delivery_address)) > 500 then raise exception 'Delivery address can be at most 500 characters'; end if;
  if not exists (select 1 from public.projects where project_id = p_project_id and contractor_id = v_uid) then
    raise exception 'Choose one of your project folders';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your cart is empty';
  end if;

  -- Only material ids and quantities are read from the client; prices come from the database.
  for v_line in
    select x.material_id, sum(x.quantity) as qty, m.name, m.stock_level, m.uom, m.is_active, m.supplier_id
    from jsonb_to_recordset(p_items) as x(material_id bigint, quantity numeric)
    left join public.materials m on m.material_id = x.material_id
    group by x.material_id, m.name, m.stock_level, m.uom, m.is_active, m.supplier_id
  loop
    if v_line.name is null or not v_line.is_active or not public.is_listable_supplier(v_line.supplier_id) then
      raise exception 'One of the materials in your cart is no longer available. Remove it and try again.';
    end if;
    if v_line.qty is null or v_line.qty <= 0 or v_line.qty <> trunc(v_line.qty) then
      raise exception '%: quantity must be a whole number above 0', v_line.name;
    end if;
    if v_line.qty > v_line.stock_level then
      raise exception '%: only % % available', v_line.name, v_line.stock_level, v_line.uom;
    end if;
  end loop;

  -- Each supplier's choice must be one they offer.
  for v_supplier in
    select distinct m.supplier_id from jsonb_to_recordset(p_items) as x(material_id bigint, quantity numeric)
    join public.materials m on m.material_id = x.material_id
  loop
    v_choice := case when p_pickup_suppliers is null then p_fulfilment
                     when v_supplier = any (p_pickup_suppliers) then 'Pickup' else 'Delivery' end;
    select fulfilment_options, company_name into v_offers, v_company from public.suppliers where supplier_id = v_supplier;
    if v_offers = 'Delivery' and v_choice = 'Pickup' then raise exception '% only delivers; choose delivery for its items', v_company; end if;
    if v_offers = 'Pickup' and v_choice = 'Delivery' then raise exception '% only offers self-pickup; choose pickup for its items', v_company; end if;
  end loop;

  insert into public.procurements (contractor_id, project_id, delivery_address, payment_method)
  values (v_uid, p_project_id, trim(p_delivery_address), p_payment_method)
  returning procurement_id into v_proc;

  select count(distinct m.supplier_id) into v_count
  from jsonb_to_recordset(p_items) as x(material_id bigint, quantity numeric)
  join public.materials m on m.material_id = x.material_id;

  for v_supplier in
    select distinct m.supplier_id
    from jsonb_to_recordset(p_items) as x(material_id bigint, quantity numeric)
    join public.materials m on m.material_id = x.material_id order by 1
  loop
    v_index := v_index + 1;
    v_choice := case when p_pickup_suppliers is null then p_fulfilment
                     when v_supplier = any (p_pickup_suppliers) then 'Pickup' else 'Delivery' end;
    v_order := public.create_order_from_lines(v_uid, v_supplier, p_project_id, v_proc, trim(p_delivery_address),
      p_payment_method, trim(p_po_number) || case when v_count > 1 then '-' || v_index else '' end,
      (select jsonb_agg(jsonb_build_object('material_id', m.material_id, 'quantity', sum_q, 'unit_price', m.unit_price))
         from (select x.material_id, sum(x.quantity)::int sum_q
               from jsonb_to_recordset(p_items) as x(material_id bigint, quantity numeric) group by 1) q
         join public.materials m on m.material_id = q.material_id where m.supplier_id = v_supplier),
      case when v_choice = 'Pickup' then 0 else (select flat_delivery_fee from public.suppliers where supplier_id = v_supplier) end, null);
    if v_choice = 'Pickup' then update public.orders o set fulfilment = 'Pickup' where o.order_id = v_order; end if;
    v_ids := v_ids || v_order;
  end loop;

  return query select v_proc, v_ids;
end;
$$;

revoke execute on function public.place_order(bigint, text, text, text, jsonb, text, uuid[]) from public, anon;
grant execute on function public.place_order(bigint, text, text, text, jsonb, text, uuid[]) to authenticated;
