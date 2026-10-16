-- Sprint 5 integrity fixes: slips must be uploaded, text fields have limits, quote prices are

-- rounded to sen with sane caps, needed-by can't be past, and quote orders (created already

-- negotiated) don't count towards the supplier's time-to-accept.



create or replace function public.place_order(p_project_id bigint, p_delivery_address text, p_payment_method text,
                                   p_po_number text, p_items jsonb)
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
      (select flat_delivery_fee from public.suppliers where supplier_id = v_supplier), null);
  end loop;

  return query select v_proc, v_ids;
end;
$$;

create or replace function public.ship_order(p_order_id bigint, p_delivery_date date, p_driver_name text, p_driver_phone text,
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

create or replace function public.cancel_order(p_order_id bigint, p_reason text default null) returns void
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
  if char_length(trim(coalesce(p_reason, ''))) > 500 then raise exception 'The reason can be at most 500 characters'; end if;
  -- Stock was only deducted on acceptance, so only a Processing order gives it back.
  if o.order_status = 'Processing' then
    update public.materials m set stock_level = m.stock_level + oi.quantity
    from public.order_items oi where oi.order_id = p_order_id and m.material_id = oi.material_id;
  end if;
  update public.orders set order_status = 'Cancelled', cancel_reason = nullif(trim(p_reason), '') where order_id = p_order_id;
  perform public.log_order_status(p_order_id, 'Cancelled');
end;
$$;

create or replace function public.submit_payment_slip(p_order_id bigint, p_slip_path text) returns void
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
  if not exists (select 1 from storage.objects where bucket_id = 'payment-slips' and name = p_slip_path) then
    raise exception 'Upload the slip first';
  end if;
  insert into public.payments (order_id, method, amount, slip_path, status)
  values (p_order_id, o.payment_method, o.total_amount, p_slip_path, 'Submitted');
  update public.orders set payment_status = 'Pending verification' where order_id = p_order_id;
end;
$$;

create or replace function public.review_payment(p_order_id bigint, p_approve boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  o := public.lock_order_for(p_order_id, 'supplier');
  if o.order_status = 'Cancelled' then raise exception 'This order was cancelled'; end if;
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

create or replace function public.request_quote(p_supplier_id uuid, p_project_id bigint, p_delivery_address text, p_payment_method text,
  p_needed_by date, p_items jsonb, p_note text default null) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_items jsonb;
  v_bad int;
  q public.quotes;
begin
  if public.auth_role() is distinct from 'contractor' or not public.is_active_user() then
    raise exception 'Only an active contractor can request quotes';
  end if;
  if not public.is_listable_supplier(p_supplier_id) then raise exception 'This supplier is not available'; end if;
  if not exists (select 1 from public.projects where project_id = p_project_id and contractor_id = v_uid) then
    raise exception 'Choose one of your project folders';
  end if;
  if coalesce(trim(p_delivery_address), '') = '' then raise exception 'Enter a delivery address'; end if;
  if p_payment_method is null or p_payment_method not in ('Online Banking', 'Bank Transfer', 'Credit Terms (30 days)') then
    raise exception 'Choose a payment method';
  end if;
  if p_needed_by < (now() at time zone 'Asia/Kuching')::date then raise exception 'Needed by can''t be in the past'; end if;
  if char_length(trim(coalesce(p_note, ''))) > 1000 then raise exception 'Notes can be at most 1000 characters'; end if;
  if char_length(trim(p_delivery_address)) > 500 then raise exception 'Delivery address can be at most 500 characters'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Add at least one material to the request';
  end if;
  if (select count(distinct (e->>'material_id')) from jsonb_array_elements(p_items) e) <> jsonb_array_length(p_items) then
    raise exception 'List each material only once, with its total quantity';
  end if;
  select count(*) into v_bad
  from jsonb_to_recordset(p_items) as x(material_id bigint, quantity numeric, target_price numeric)
  left join public.materials m on m.material_id = x.material_id
  where m.material_id is null or m.supplier_id <> p_supplier_id or not m.is_active
     or x.quantity is null or x.quantity <= 0 or x.quantity <> trunc(x.quantity) or x.quantity > 1000000
     or (x.target_price is not null and (x.target_price <= 0 or x.target_price > 10000000));
  if v_bad > 0 then
    raise exception 'Each material must be this supplier''s, with a whole quantity above 0 and any target price above RM 0';
  end if;
  select jsonb_agg(jsonb_build_object('material_id', m.material_id, 'name', m.name, 'uom', m.uom,
           'quantity', x.quantity::int, 'target_price', round(x.target_price, 2)) order by m.material_id)
    into v_items
  from jsonb_to_recordset(p_items) as x(material_id bigint, quantity numeric, target_price numeric)
  join public.materials m on m.material_id = x.material_id;

  insert into public.quotes (conversation_id, contractor_id, supplier_id, project_id, delivery_address, payment_method, needed_by)
  values (public.ensure_conversation(p_supplier_id, v_uid), v_uid, p_supplier_id, p_project_id, trim(p_delivery_address),
          p_payment_method, p_needed_by)
  returning * into q;
  insert into public.quote_revisions (quote_id, round, proposed_by, items, note)
  values (q.quote_id, 0, v_uid, v_items, nullif(trim(p_note), ''));
  perform public.quote_event(q, 'Quote request QT-' || q.quote_id, p_supplier_id, 'quote_requested', 'Quote request QT-' || q.quote_id);
  return q.quote_id;
end;
$$;

create or replace function public.respond_quote(p_quote_id bigint, p_items jsonb, p_delivery_fee numeric, p_lead_time_days int,
  p_valid_until date, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  q public.quotes;
  v_last public.quote_revisions;
  v_round int;
  v_items jsonb;
  v_bad int;
  v_total numeric;
  v_is_supplier boolean;
begin
  select * into q from public.quotes where quote_id = p_quote_id for update;
  if not found or auth.uid() not in (q.supplier_id, q.contractor_id) then raise exception 'Quote not found'; end if;
  if not public.is_active_user() then raise exception 'Your account cannot make changes right now'; end if;
  if public.quote_is_expired(q) then raise exception 'This offer has expired. Ask for a new quote.'; end if;
  if q.status not in ('requested', 'offered', 'countered') then raise exception 'This quote is already %', q.status; end if;
  v_is_supplier := auth.uid() = q.supplier_id;
  select * into v_last from public.quote_revisions where quote_id = p_quote_id order by round desc limit 1;
  if q.status = 'requested' and not v_is_supplier then raise exception 'Wait for the supplier''s offer'; end if;
  if q.status <> 'requested' and v_last.proposed_by = auth.uid() then raise exception 'Wait for the other side to respond'; end if;
  v_round := v_last.round + 1;
  if v_round > 5 then raise exception 'This negotiation has reached 5 rounds. Accept or decline the latest offer.'; end if;
  if p_valid_until is null or p_valid_until < (now() at time zone 'Asia/Kuching')::date then
    raise exception 'Choose a valid-until date from today onwards';
  end if;
  if p_delivery_fee is null or p_delivery_fee < 0 then raise exception 'Delivery fee must be RM 0 or more'; end if;
  if p_delivery_fee > 100000 then raise exception 'Delivery fee can be at most RM 100,000'; end if;
  if char_length(trim(coalesce(p_note, ''))) > 1000 then raise exception 'Notes can be at most 1000 characters'; end if;
  if exists (select 1 from jsonb_to_recordset(p_items) as x(material_id bigint, unit_price numeric) where x.unit_price > 1000000) then
    raise exception 'Unit price can be at most RM 1,000,000';
  end if;
  if p_lead_time_days is null or p_lead_time_days not between 0 and 365 then raise exception 'Lead time must be 0 to 365 days'; end if;

  -- Prices are negotiated; the requested materials and quantities stay as asked.
  select count(*) into v_bad
  from jsonb_array_elements(v_last.items) r
  left join jsonb_to_recordset(p_items) as x(material_id bigint, unit_price numeric) on x.material_id = (r->>'material_id')::bigint
  where x.unit_price is null or x.unit_price <= 0 or x.unit_price > 10000000;
  if v_bad > 0 or jsonb_array_length(p_items) <> jsonb_array_length(v_last.items) then
    raise exception 'Give a price above RM 0 for every requested material';
  end if;
  select jsonb_agg(jsonb_build_object('material_id', r->'material_id', 'name', r->'name', 'uom', r->'uom',
           'quantity', r->'quantity', 'unit_price', round(x.unit_price, 2)) order by (r->>'material_id')::bigint), sum((r->>'quantity')::int * round(x.unit_price, 2))
    into v_items, v_total
  from jsonb_array_elements(v_last.items) r
  join jsonb_to_recordset(p_items) as x(material_id bigint, unit_price numeric) on x.material_id = (r->>'material_id')::bigint;

  insert into public.quote_revisions (quote_id, round, proposed_by, items, delivery_fee, lead_time_days, note)
  values (p_quote_id, v_round, auth.uid(), v_items, round(p_delivery_fee, 2), p_lead_time_days, nullif(trim(p_note), ''));
  update public.quotes set status = case when q.status = 'requested' then 'offered' else 'countered' end, valid_until = p_valid_until
   where quote_id = p_quote_id returning * into q;
  perform public.quote_event(q,
    format('QT-%s %s: RM %s incl. delivery, valid until %s', q.quote_id,
      case when q.status = 'offered' then 'offer' else 'counter-offer' end,
      to_char(v_total + round(p_delivery_fee, 2), 'FM999,999,990.00'), p_valid_until),
    case when v_is_supplier then q.contractor_id else q.supplier_id end,
    case when q.status = 'offered' then 'quote_offered' else 'quote_countered' end,
    case when q.status = 'offered' then 'Offer for QT-' || q.quote_id else 'Counter-offer on QT-' || q.quote_id end);
end;
$$;

create or replace function public.avg_hours_to(p_order_ids bigint[], p_status text) returns numeric
language sql stable security definer set search_path = public as $$
  select round(avg(extract(epoch from (b.changed_at - a.changed_at)) / 3600)::numeric, 1)
  from public.order_status_history a
  join public.order_status_history b on b.order_id = a.order_id and b.status = p_status
  where a.status = 'Pending' and a.order_id = any (p_order_ids)
    -- An order made from a quote starts already agreed, so it says nothing about time to accept.
    and (p_status <> 'Processing' or not exists (select 1 from public.orders o where o.order_id = a.order_id and o.quote_id is not null))
$$;

-- Backstops for the limits above (the functions give the readable messages).
alter table public.orders
  add constraint orders_po_number_len check (char_length(po_number) <= 60),
  add constraint orders_delivery_address_len check (char_length(delivery_address) <= 500),
  add constraint orders_cancel_reason_len check (char_length(cancel_reason) <= 500),
  add constraint orders_driver_name_len check (char_length(driver_name) <= 100),
  add constraint orders_vehicle_no_len check (char_length(vehicle_no) <= 100),
  add constraint orders_driver_phone_len check (char_length(driver_phone) <= 30),
  add constraint orders_eta_len check (char_length(eta) <= 100);
alter table public.procurements add constraint procurements_delivery_address_len check (char_length(delivery_address) <= 500);

-- A first folder that isn't a number is simply not a conversation (instead of a cast error).
-- CASE, because AND doesn't guarantee the regex check runs before the cast.
drop policy message_attachments_insert on storage.objects;
drop policy message_attachments_select on storage.objects;
create policy message_attachments_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'message-attachments' and (storage.foldername(name))[2] = auth.uid()::text
              and public.is_active_user() 
              and case when (storage.foldername(name))[1] ~ '^[0-9]{1,18}$'
                       then public.is_conversation_party(((storage.foldername(name))[1])::bigint) else false end);
create policy message_attachments_select on storage.objects for select to authenticated
  using (bucket_id = 'message-attachments' 
         and case when (storage.foldername(name))[1] ~ '^[0-9]{1,18}$'
                  then public.is_conversation_party(((storage.foldername(name))[1])::bigint) else false end);
