-- Order lifecycle (report Fig. 4.15–4.20). Every change goes through these functions,
-- which check the caller, the current status and the payment rule, and log history.

create function public.log_order_status(p_order_id bigint, p_status text) returns void
language sql security definer set search_path = public as $$
  insert into public.order_status_history (order_id, status, changed_by) values (p_order_id, p_status, auth.uid())
$$;

-- Loads an order for the caller with a row lock, or raises if it isn't theirs.
create function public.lock_order_for(p_order_id bigint, p_role text) returns public.orders
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  if not public.is_active_user() then
    raise exception 'Your account cannot make changes right now';
  end if;
  select * into o from public.orders where order_id = p_order_id for update;
  if not found
     or (p_role = 'supplier' and o.supplier_id is distinct from auth.uid())
     or (p_role = 'contractor' and o.contractor_id is distinct from auth.uid()) then
    raise exception 'Order not found';
  end if;
  return o;
end;
$$;

create function public.place_order(p_project_id bigint, p_delivery_address text, p_payment_method text,
                                   p_po_number text, p_items jsonb)
returns table (procurement_id bigint, order_ids bigint[])
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_project public.projects;
  v_contractor record;
  v_sup record;
  v_line record;
  v_supplier uuid;
  v_proc bigint;
  v_order bigint;
  v_ids bigint[] := '{}';
  v_count int;
  v_index int := 0;
  v_today date := (now() at time zone 'Asia/Kuching')::date;
begin
  if public.auth_role() is distinct from 'contractor' or not public.is_active_user() then
    raise exception 'Only an active contractor can place orders';
  end if;
  if p_payment_method is null or p_payment_method not in ('Online Banking', 'Bank Transfer', 'Credit Terms (30 days)') then
    raise exception 'Choose a payment method';
  end if;
  if coalesce(trim(p_po_number), '') = '' then raise exception 'Enter a purchase order number'; end if;
  if coalesce(trim(p_delivery_address), '') = '' then raise exception 'Enter a delivery address'; end if;
  select * into v_project from public.projects where project_id = p_project_id and contractor_id = v_uid;
  if not found then raise exception 'Choose one of your project folders'; end if;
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

  select c.company_name, u.phone_number into v_contractor
  from public.contractors c join public.users u on u.user_id = c.contractor_id where c.contractor_id = v_uid;

  insert into public.procurements (contractor_id, project_id, delivery_address, payment_method)
  values (v_uid, p_project_id, trim(p_delivery_address), p_payment_method)
  returning procurement_id into v_proc;

  select count(distinct m.supplier_id) into v_count
  from jsonb_to_recordset(p_items) as x(material_id bigint, quantity numeric)
  join public.materials m on m.material_id = x.material_id;

  for v_supplier in
    select distinct m.supplier_id
    from jsonb_to_recordset(p_items) as x(material_id bigint, quantity numeric)
    join public.materials m on m.material_id = x.material_id
    order by 1
  loop
    v_index := v_index + 1;
    select s.company_name, s.flat_delivery_fee, s.ssm_number, u.phone_number into v_sup
    from public.suppliers s join public.users u on u.user_id = s.supplier_id where s.supplier_id = v_supplier;

    insert into public.orders (procurement_id, contractor_id, supplier_id, project_id, payment_method, po_number,
      delivery_address, delivery_fee, due_date, payment_status, contractor_company, contractor_phone,
      supplier_company, supplier_phone, supplier_ssm_number, project_name)
    values (v_proc, v_uid, v_supplier, p_project_id, p_payment_method,
      trim(p_po_number) || case when v_count > 1 then '-' || v_index else '' end,
      trim(p_delivery_address), v_sup.flat_delivery_fee,
      case when p_payment_method = 'Credit Terms (30 days)' then v_today + 30 else v_today end,
      case when p_payment_method = 'Online Banking' then 'Paid' else 'Unpaid' end,
      v_contractor.company_name, v_contractor.phone_number,
      v_sup.company_name, v_sup.phone_number, v_sup.ssm_number, v_project.project_name)
    returning order_id into v_order;

    insert into public.order_items (order_id, material_id, quantity, price_at_purchase, material_name, uom)
    select v_order, m.material_id, sum(x.quantity)::int, m.unit_price, m.name, m.uom
    from jsonb_to_recordset(p_items) as x(material_id bigint, quantity numeric)
    join public.materials m on m.material_id = x.material_id
    where m.supplier_id = v_supplier
    group by m.material_id, m.unit_price, m.name, m.uom;

    update public.orders
       set total_amount = delivery_fee + (select coalesce(sum(subtotal), 0) from public.order_items where order_id = v_order),
           invoice_number = 'INV-' || extract(year from now() at time zone 'Asia/Kuching')::int || '-' || v_order
     where order_id = v_order;

    -- Online Banking is a simulated FPX payment: confirmed at checkout.
    if p_payment_method = 'Online Banking' then
      insert into public.payments (order_id, method, amount, status)
      select v_order, p_payment_method, total_amount, 'Verified' from public.orders where order_id = v_order;
    end if;

    perform public.log_order_status(v_order, 'Pending');
    v_ids := v_ids || v_order;
  end loop;

  return query select v_proc, v_ids;
end;
$$;

create function public.accept_order(p_order_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders; v_line record;
begin
  o := public.lock_order_for(p_order_id, 'supplier');
  if o.order_status <> 'Pending' then
    raise exception 'Only a Pending order can be accepted (this one is %)', o.order_status;
  end if;
  if o.payment_status <> 'Paid' and o.payment_method <> 'Credit Terms (30 days)' then
    raise exception 'Wait until the payment is verified before accepting this order';
  end if;
  -- Lock the stock rows in a fixed order so two acceptances can't both take the last units.
  for v_line in
    select oi.material_id, oi.quantity, oi.material_name, m.stock_level, m.uom
    from public.order_items oi join public.materials m on m.material_id = oi.material_id
    where oi.order_id = p_order_id order by oi.material_id
    for update of m
  loop
    if v_line.stock_level < v_line.quantity then
      raise exception '%: only % % available', v_line.material_name, v_line.stock_level, v_line.uom;
    end if;
    update public.materials set stock_level = stock_level - v_line.quantity where material_id = v_line.material_id;
  end loop;
  update public.orders set order_status = 'Processing' where order_id = p_order_id;
  perform public.log_order_status(p_order_id, 'Processing');
end;
$$;

create function public.ship_order(p_order_id bigint, p_delivery_date date, p_driver_name text, p_driver_phone text,
                                  p_vehicle_no text, p_eta text default null) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  o := public.lock_order_for(p_order_id, 'supplier');
  if o.order_status <> 'Processing' then
    raise exception 'Accept the order before marking it shipped (this one is %)', o.order_status;
  end if;
  if p_delivery_date is null or coalesce(trim(p_driver_name), '') = '' or coalesce(trim(p_driver_phone), '') = ''
     or coalesce(trim(p_vehicle_no), '') = '' then
    raise exception 'Enter the delivery date, driver name, driver phone and vehicle number';
  end if;
  update public.orders
     set order_status = 'Shipped', delivery_date = p_delivery_date, driver_name = trim(p_driver_name),
         driver_phone = trim(p_driver_phone), vehicle_no = trim(p_vehicle_no), eta = nullif(trim(p_eta), '')
   where order_id = p_order_id;
  perform public.log_order_status(p_order_id, 'Shipped');
end;
$$;

create function public.confirm_delivery(p_order_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  o := public.lock_order_for(p_order_id, 'contractor');
  if o.order_status <> 'Shipped' then
    raise exception 'Only a shipped order can be confirmed as delivered (this one is %)', o.order_status;
  end if;
  update public.orders set order_status = 'Delivered' where order_id = p_order_id;
  perform public.log_order_status(p_order_id, 'Delivered');
end;
$$;

create function public.cancel_order(p_order_id bigint, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders; v_is_supplier boolean;
begin
  select * into o from public.orders where order_id = p_order_id;
  v_is_supplier := found and o.supplier_id = auth.uid();
  o := public.lock_order_for(p_order_id, case when v_is_supplier then 'supplier' else 'contractor' end);
  if v_is_supplier then
    if o.order_status not in ('Pending', 'Processing') then
      raise exception 'This order can no longer be cancelled (it is %)', o.order_status;
    end if;
    if coalesce(trim(p_reason), '') = '' then
      raise exception 'Give the contractor a reason for cancelling';
    end if;
  elsif o.order_status <> 'Pending' then
    raise exception 'The supplier has already accepted this order. Message them to cancel it.';
  end if;
  -- Stock was only deducted on acceptance, so only a Processing order gives it back.
  if o.order_status = 'Processing' then
    update public.materials m set stock_level = m.stock_level + oi.quantity
    from public.order_items oi where oi.order_id = p_order_id and m.material_id = oi.material_id;
  end if;
  update public.orders set order_status = 'Cancelled', cancel_reason = nullif(trim(p_reason), '') where order_id = p_order_id;
  perform public.log_order_status(p_order_id, 'Cancelled');
end;
$$;

create function public.submit_payment_slip(p_order_id bigint, p_slip_path text) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  o := public.lock_order_for(p_order_id, 'contractor');
  if o.payment_method <> 'Bank Transfer' then raise exception 'Payment slips are only for bank transfer orders'; end if;
  if o.order_status = 'Cancelled' then raise exception 'This order was cancelled'; end if;
  if o.payment_status <> 'Unpaid' then raise exception 'This order is already % ', lower(o.payment_status); end if;
  if p_slip_path is null or split_part(p_slip_path, '/', 1) <> auth.uid()::text
     or split_part(p_slip_path, '/', 2) <> p_order_id::text then
    raise exception 'Upload the transfer slip first';
  end if;
  insert into public.payments (order_id, method, amount, slip_path, status)
  values (p_order_id, o.payment_method, o.total_amount, p_slip_path, 'Submitted');
  update public.orders set payment_status = 'Pending verification' where order_id = p_order_id;
end;
$$;

create function public.review_payment(p_order_id bigint, p_approve boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  o := public.lock_order_for(p_order_id, 'supplier');
  if o.payment_status <> 'Pending verification' then raise exception 'There is no payment slip waiting for review'; end if;
  if not p_approve and coalesce(trim(p_reason), '') = '' then raise exception 'Give a reason for rejecting the slip'; end if;
  update public.payments
     set status = case when p_approve then 'Verified' else 'Rejected' end,
         reject_reason = case when p_approve then null else trim(p_reason) end,
         verified_by = auth.uid()
   where payment_id = (select max(payment_id) from public.payments where order_id = p_order_id and status = 'Submitted');
  update public.orders set payment_status = case when p_approve then 'Paid' else 'Unpaid' end where order_id = p_order_id;
end;
$$;

create function public.record_payment(p_order_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  o := public.lock_order_for(p_order_id, 'supplier');
  if o.payment_method <> 'Credit Terms (30 days)' then raise exception 'Only credit-term payments are recorded by hand'; end if;
  if o.order_status = 'Cancelled' then raise exception 'This order was cancelled'; end if;
  if o.payment_status = 'Paid' then raise exception 'This order is already paid'; end if;
  insert into public.payments (order_id, method, amount, status, verified_by)
  values (p_order_id, o.payment_method, o.total_amount, 'Verified', auth.uid());
  update public.orders set payment_status = 'Paid' where order_id = p_order_id;
end;
$$;

create function public.rate_order(p_order_id bigint, p_score int, p_comment text default null) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  o := public.lock_order_for(p_order_id, 'contractor');
  if o.order_status <> 'Delivered' then raise exception 'You can rate a supplier once the order is delivered'; end if;
  if p_score is null or p_score not between 1 and 5 then raise exception 'Choose 1 to 5 stars'; end if;
  if exists (select 1 from public.ratings where order_id = p_order_id) then raise exception 'You have already rated this order'; end if;
  insert into public.ratings (order_id, contractor_id, supplier_id, score, comment)
  values (p_order_id, o.contractor_id, o.supplier_id, p_score, nullif(trim(p_comment), ''));
end;
$$;

-- Keep suppliers.avg_rating (report Table 4.7) in step with the ratings.
create function public.refresh_avg_rating() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('supplykita.trusted', 'on', true);
  update public.suppliers
     set avg_rating = (select round(avg(score), 2) from public.ratings where supplier_id = new.supplier_id)
   where supplier_id = new.supplier_id;
  return new;
end;
$$;
create trigger ratings_refresh_avg after insert on public.ratings
  for each row execute function public.refresh_avg_rating();

do $$
declare f text;
begin
  foreach f in array array[
    'place_order(bigint, text, text, text, jsonb)', 'accept_order(bigint)',
    'ship_order(bigint, date, text, text, text, text)', 'confirm_delivery(bigint)', 'cancel_order(bigint, text)',
    'submit_payment_slip(bigint, text)', 'review_payment(bigint, boolean, text)', 'record_payment(bigint)',
    'rate_order(bigint, integer, text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  foreach f in array array['log_order_status(bigint, text)', 'lock_order_for(bigint, text)', 'refresh_avg_rating()'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
  end loop;
end;
$$;
