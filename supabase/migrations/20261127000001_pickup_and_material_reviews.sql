-- V2 Stage 4: delivery or self-pickup, and reviews of the materials themselves.

-- 1. Delivery or self-pickup, chosen at checkout. Pickup has no delivery fee and no driver details:
--    the supplier marks it "ready for pickup" (stored as Shipped) and the contractor confirms collection.
alter table public.orders add column fulfilment text not null default 'Delivery' check (fulfilment in ('Delivery', 'Pickup'));

drop function public.place_order(bigint, text, text, text, jsonb);
create function public.place_order(p_project_id bigint, p_delivery_address text, p_payment_method text,
                                   p_po_number text, p_items jsonb, p_fulfilment text default 'Delivery')
returns table (procurement_id bigint, order_ids bigint[])
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_line record;
  v_supplier uuid;
  v_proc bigint;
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
    v_ids := v_ids || public.create_order_from_lines(v_uid, v_supplier, p_project_id, v_proc, trim(p_delivery_address),
      p_payment_method, trim(p_po_number) || case when v_count > 1 then '-' || v_index else '' end,
      (select jsonb_agg(jsonb_build_object('material_id', m.material_id, 'quantity', sum_q, 'unit_price', m.unit_price))
         from (select x.material_id, sum(x.quantity)::int sum_q
               from jsonb_to_recordset(p_items) as x(material_id bigint, quantity numeric) group by 1) q
         join public.materials m on m.material_id = q.material_id where m.supplier_id = v_supplier),
      case when p_fulfilment = 'Pickup' then 0 else (select flat_delivery_fee from public.suppliers where supplier_id = v_supplier) end, null);
  end loop;

  if p_fulfilment = 'Pickup' then update public.orders o set fulfilment = 'Pickup' where o.order_id = any (v_ids); end if;

  return query select v_proc, v_ids;
end;
$$;

revoke execute on function public.place_order(bigint, text, text, text, jsonb, text) from public, anon;
grant execute on function public.place_order(bigint, text, text, text, jsonb, text) to authenticated;

create or replace function public.ship_order(p_order_id bigint, p_delivery_date date, p_driver_name text, p_driver_phone text,
                                  p_vehicle_no text, p_eta text default null) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  o := public.lock_order_for(p_order_id, 'supplier');
  if o.order_status <> 'Processing' then
    raise exception 'Accept the order before marking it shipped (this one is %)', o.order_status;
  end if;
  if o.fulfilment = 'Pickup' then raise exception 'This order is self-pickup: mark it ready for pickup instead'; end if;
  if p_delivery_date is null or coalesce(trim(p_driver_name), '') = '' or coalesce(trim(p_driver_phone), '') = ''
     or coalesce(trim(p_vehicle_no), '') = '' then
    raise exception 'Enter the delivery date, driver name, driver phone and vehicle number';
  end if;
  if char_length(trim(p_driver_name)) > 100 or char_length(trim(p_vehicle_no)) > 100 or char_length(trim(coalesce(p_eta, ''))) > 100 then
    raise exception 'Driver name, vehicle number and ETA can be at most 100 characters each';
  end if;
  if char_length(trim(p_driver_phone)) > 30 then raise exception 'Driver phone can be at most 30 characters'; end if;
  update public.orders
     set order_status = 'Shipped', delivery_date = p_delivery_date, driver_name = trim(p_driver_name),
         driver_phone = trim(p_driver_phone), vehicle_no = trim(p_vehicle_no), eta = nullif(trim(p_eta), '')
   where order_id = p_order_id;
  perform public.log_order_status(p_order_id, 'Shipped');
end;
$$;

create function public.ready_for_pickup(p_order_id bigint, p_ready_date date default null) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  o := public.lock_order_for(p_order_id, 'supplier');
  if o.fulfilment <> 'Pickup' then raise exception 'This order is for delivery: enter the driver details instead'; end if;
  if o.order_status <> 'Processing' then
    raise exception 'Accept the order before marking it ready (this one is %)', o.order_status;
  end if;
  update public.orders
     set order_status = 'Shipped', delivery_date = coalesce(p_ready_date, (now() at time zone 'Asia/Kuching')::date)
   where order_id = p_order_id;
  perform public.log_order_status(p_order_id, 'Shipped');
end;
$$;
revoke execute on function public.ready_for_pickup(bigint, date) from public, anon;
grant execute on function public.ready_for_pickup(bigint, date) to authenticated;

-- Notifications and chat cards say "ready for pickup" instead of "on the way".
create or replace function public.notify_order_updated() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  ref text := 'ORD-' || new.order_id;
  to_contractor text := '/contractor/orders?order=' || ref;
  to_supplier text := '/supplier/fulfillment?order=' || ref;
  v_reason text;
begin
  if public.is_seeding() then return null; end if;

  if new.order_status is distinct from old.order_status then
    case new.order_status
      when 'Processing' then
        perform public.notify(new.contractor_id, 'order_accepted', 'Order ' || ref || ' accepted',
          format('%s accepted your order and is preparing it.', new.supplier_company), to_contractor);
      when 'Shipped' then
        if new.fulfilment = 'Pickup' then
          perform public.notify(new.contractor_id, 'order_shipped', 'Order ' || ref || ' is ready for pickup',
            format('Collect it from %s from %s.', new.supplier_company, new.delivery_date), to_contractor);
        else
          perform public.notify(new.contractor_id, 'order_shipped', 'Order ' || ref || ' is on the way',
            format('Delivery %s · driver %s (%s) · vehicle %s.', new.delivery_date, new.driver_name, new.driver_phone, new.vehicle_no),
            to_contractor);
        end if;
      when 'Delivered' then
        perform public.notify(new.supplier_id, 'order_delivered', 'Order ' || ref || ' delivered',
          format('%s confirmed they received the order.', new.contractor_company), to_supplier);
      when 'Cancelled' then
        if auth.uid() = new.supplier_id then
          perform public.notify(new.contractor_id, 'order_cancelled', 'Order ' || ref || ' cancelled',
            format('%s cancelled it: %s', new.supplier_company, coalesce(new.cancel_reason, 'no reason given')), to_contractor);
        else
          perform public.notify(new.supplier_id, 'order_cancelled', 'Order ' || ref || ' cancelled',
            format('%s cancelled the order.', new.contractor_company), to_supplier);
        end if;
      else null;
    end case;
  end if;

  if new.payment_status is distinct from old.payment_status then
    if new.payment_status = 'Pending verification' then
      perform public.notify(new.supplier_id, 'slip_uploaded', 'Payment slip for ' || ref,
        format('%s uploaded a bank transfer slip for RM %s.', new.contractor_company, to_char(new.total_amount, 'FM999,999,990.00')),
        to_supplier);
    elsif new.payment_status = 'Paid' then
      perform public.notify(new.contractor_id, 'payment_verified', 'Payment for ' || ref || ' verified',
        format('%s confirmed your payment.', new.supplier_company), to_contractor);
    elsif new.payment_status = 'Unpaid' and old.payment_status = 'Pending verification' then
      select reject_reason into v_reason from public.payments
       where order_id = new.order_id and status = 'Rejected' order by payment_id desc limit 1;
      perform public.notify(new.contractor_id, 'slip_rejected', 'Payment slip for ' || ref || ' rejected',
        format('Reason: %s. Please upload a new slip.', coalesce(v_reason, 'not given')), to_contractor);
    end if;
  end if;
  return null;
end;
$$;

create or replace function public.order_chat_events() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_conv bigint := public.ensure_conversation(new.supplier_id, new.contractor_id);
begin
  if public.is_seeding() then return null; end if;
  if tg_op = 'INSERT' then
    perform public.post_event(v_conv, 'ORD-' || new.order_id || ' placed', new.order_id, null, 'order_event');
  elsif new.order_status is distinct from old.order_status then
    perform public.post_event(v_conv, 'ORD-' || new.order_id || ' ' || case new.order_status
      when 'Processing' then 'accepted' when 'Shipped' then case when new.fulfilment = 'Pickup' then 'ready for pickup' else 'shipped' end when 'Delivered' then 'delivered'
      when 'Cancelled' then 'cancelled' else lower(new.order_status) end, new.order_id, null, 'order_event');
  end if;
  return null;
end;
$$;

-- 2. Material reviews: alongside the supplier rating, the contractor can rate each material they received.
create table public.material_reviews (
  review_id bigint generated by default as identity primary key,
  order_id bigint not null references public.orders on delete cascade,
  material_id bigint not null references public.materials on delete cascade,
  contractor_id uuid not null references public.contractors on delete cascade,
  score int not null check (score between 1 and 5),
  comment text check (char_length(comment) <= 500),
  created_at timestamptz not null default now(),
  unique (order_id, material_id)
);
create index material_reviews_material on public.material_reviews (material_id);
alter table public.material_reviews enable row level security;
create policy material_reviews_select on public.material_reviews for select to authenticated
  using (contractor_id = auth.uid() or public.is_admin()
         or exists (select 1 from public.materials m where m.material_id = material_reviews.material_id and m.supplier_id = auth.uid()));

-- p_items: [{material_id, score, comment?}] for materials in this delivered order.
create function public.review_materials(p_order_id bigint, p_items jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders; r record;
begin
  o := public.lock_order_for(p_order_id, 'contractor');
  if o.order_status <> 'Delivered' then raise exception 'You can review materials once the order is delivered'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then return; end if;
  for r in select * from jsonb_to_recordset(p_items) as x(material_id bigint, score int, comment text) loop
    if not exists (select 1 from public.order_items i where i.order_id = p_order_id and i.material_id = r.material_id) then
      raise exception 'That material is not in this order';
    end if;
    if r.score is null or r.score not between 1 and 5 then raise exception 'Choose 1 to 5 stars for each material'; end if;
    if char_length(coalesce(r.comment, '')) > 500 then raise exception 'Material comments can be at most 500 characters'; end if;
    if exists (select 1 from public.material_reviews where order_id = p_order_id and material_id = r.material_id) then
      raise exception 'You have already reviewed this material for this order';
    end if;
    insert into public.material_reviews (order_id, material_id, contractor_id, score, comment)
    values (p_order_id, r.material_id, o.contractor_id, r.score, nullif(trim(r.comment), ''));
  end loop;
end;
$$;
revoke execute on function public.review_materials(bigint, jsonb) from public, anon;
grant execute on function public.review_materials(bigint, jsonb) to authenticated;

-- Average stars per material, for every material the caller can see (no reviewer details).
create view public.material_rating_summary with (security_invoker = false) as
  select m.material_id, round(avg(r.score), 1) as avg_score, count(*)::int as review_count
  from public.material_reviews r join public.materials m on m.material_id = r.material_id
  where m.supplier_id = auth.uid() or public.is_admin() or (m.is_active and public.is_listable_supplier(m.supplier_id))
  group by m.material_id;
revoke all on public.material_rating_summary from public, anon;
grant select on public.material_rating_summary to authenticated;
