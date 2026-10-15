-- Quotation and negotiation (report Fig. 4.16). Checkout, supplier acceptance and quote
-- acceptance share two internal steps so payment, stock and snapshot rules live in one place.

-- Creates one Pending order from priced lines [{material_id, quantity, unit_price}] for a supplier.
create function public.create_order_from_lines(p_contractor uuid, p_supplier uuid, p_project bigint, p_procurement bigint,
  p_address text, p_method text, p_po text, p_lines jsonb, p_delivery_fee numeric, p_quote bigint) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  v_order bigint;
  v_contractor record;
  v_sup record;
  v_project public.projects;
  v_today date := (now() at time zone 'Asia/Kuching')::date;
begin
  select c.company_name, u.phone_number into v_contractor
  from public.contractors c join public.users u on u.user_id = c.contractor_id where c.contractor_id = p_contractor;
  select s.company_name, s.ssm_number, u.phone_number into v_sup
  from public.suppliers s join public.users u on u.user_id = s.supplier_id where s.supplier_id = p_supplier;
  select * into v_project from public.projects where project_id = p_project;

  insert into public.orders (procurement_id, contractor_id, supplier_id, project_id, quote_id, payment_method, po_number,
    delivery_address, delivery_fee, due_date, payment_status, contractor_company, contractor_phone,
    supplier_company, supplier_phone, supplier_ssm_number, project_name)
  values (p_procurement, p_contractor, p_supplier, p_project, p_quote, p_method, p_po, p_address, p_delivery_fee,
    case when p_method = 'Credit Terms (30 days)' then v_today + 30 else v_today end,
    case when p_method = 'Online Banking' then 'Paid' else 'Unpaid' end,
    v_contractor.company_name, v_contractor.phone_number, v_sup.company_name, v_sup.phone_number, v_sup.ssm_number, v_project.project_name)
  returning order_id into v_order;

  insert into public.order_items (order_id, material_id, quantity, price_at_purchase, material_name, uom)
  select v_order, m.material_id, (l->>'quantity')::int, (l->>'unit_price')::numeric, m.name, m.uom
  from jsonb_array_elements(p_lines) l join public.materials m on m.material_id = (l->>'material_id')::bigint;

  update public.orders
     set total_amount = delivery_fee + (select coalesce(sum(subtotal), 0) from public.order_items where order_id = v_order),
         invoice_number = 'INV-' || extract(year from now() at time zone 'Asia/Kuching')::int || '-' || v_order
   where order_id = v_order;

  -- Online Banking is a simulated FPX payment: confirmed immediately.
  if p_method = 'Online Banking' then
    insert into public.payments (order_id, method, amount, status)
    select v_order, p_method, total_amount, 'Verified' from public.orders where order_id = v_order;
  end if;
  perform public.log_order_status(v_order, 'Pending');
  return v_order;
end;
$$;

-- Locks the order's stock rows in a fixed order, deducts stock and moves the order to Processing.
create function public.start_processing(p_order bigint) returns void
language plpgsql security definer set search_path = public as $$
declare v_line record;
begin
  for v_line in
    select oi.material_id, oi.quantity, oi.material_name, m.stock_level, m.uom
    from public.order_items oi join public.materials m on m.material_id = oi.material_id
    where oi.order_id = p_order order by oi.material_id
    for update of m
  loop
    if v_line.stock_level < v_line.quantity then
      raise exception '%: only % % available', v_line.material_name, v_line.stock_level, v_line.uom;
    end if;
    update public.materials set stock_level = stock_level - v_line.quantity where material_id = v_line.material_id;
  end loop;
  update public.orders set order_status = 'Processing' where order_id = p_order;
  perform public.log_order_status(p_order, 'Processing');
end;
$$;

create or replace function public.accept_order(p_order_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  o := public.lock_order_for(p_order_id, 'supplier');
  if o.order_status <> 'Pending' then
    raise exception 'Only a Pending order can be accepted (this one is %)', o.order_status;
  end if;
  if o.payment_status <> 'Paid' and o.payment_method <> 'Credit Terms (30 days)' then
    raise exception 'Wait until the payment is verified before accepting this order';
  end if;
  perform public.start_processing(p_order_id);
end;
$$;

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

-- Quotes ----------------------------------------------------------------------------
create function public.quote_is_expired(q public.quotes) returns boolean
language sql stable as $$
  select q.status in ('offered', 'countered') and q.valid_until < (now() at time zone 'Asia/Kuching')::date
$$;

create function public.quote_event(q public.quotes, p_body text, p_notify uuid, p_type text, p_title text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.post_event(q.conversation_id, p_body, null, q.quote_id, 'quote');
  perform public.notify(p_notify, p_type, p_title, p_body,
    case when p_notify = q.supplier_id then '/supplier/messages?c=' else '/contractor/messages?c=' end || q.conversation_id);
end;
$$;

create function public.request_quote(p_supplier_id uuid, p_project_id bigint, p_delivery_address text, p_payment_method text,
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
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Add at least one material to the request';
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
           'quantity', x.quantity::int, 'target_price', x.target_price) order by m.material_id)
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

create function public.respond_quote(p_quote_id bigint, p_items jsonb, p_delivery_fee numeric, p_lead_time_days int,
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
           'quantity', r->'quantity', 'unit_price', x.unit_price) order by (r->>'material_id')::bigint), sum((r->>'quantity')::int * x.unit_price)
    into v_items, v_total
  from jsonb_array_elements(v_last.items) r
  join jsonb_to_recordset(p_items) as x(material_id bigint, unit_price numeric) on x.material_id = (r->>'material_id')::bigint;

  insert into public.quote_revisions (quote_id, round, proposed_by, items, delivery_fee, lead_time_days, note)
  values (p_quote_id, v_round, auth.uid(), v_items, p_delivery_fee, p_lead_time_days, nullif(trim(p_note), ''));
  update public.quotes set status = case when q.status = 'requested' then 'offered' else 'countered' end, valid_until = p_valid_until
   where quote_id = p_quote_id returning * into q;
  perform public.quote_event(q,
    format('QT-%s %s: RM %s incl. delivery, valid until %s', q.quote_id,
      case when q.status = 'offered' then 'offer' else 'counter-offer' end,
      to_char(v_total + p_delivery_fee, 'FM999,999,990.00'), p_valid_until),
    case when v_is_supplier then q.contractor_id else q.supplier_id end,
    case when q.status = 'offered' then 'quote_offered' else 'quote_countered' end,
    case when q.status = 'offered' then 'Offer for QT-' || q.quote_id else 'Counter-offer on QT-' || q.quote_id end);
end;
$$;

create function public.accept_quote(p_quote_id bigint) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  q public.quotes;
  v_last public.quote_revisions;
  v_order bigint;
  v_bad text;
begin
  select * into q from public.quotes where quote_id = p_quote_id for update;
  if not found or auth.uid() not in (q.supplier_id, q.contractor_id) then raise exception 'Quote not found'; end if;
  if not public.is_active_user() then raise exception 'Your account cannot make changes right now'; end if;
  if public.quote_is_expired(q) then raise exception 'This offer has expired. Ask for a new quote.'; end if;
  if q.status not in ('offered', 'countered') then raise exception 'There is no open offer to accept'; end if;
  select * into v_last from public.quote_revisions where quote_id = p_quote_id order by round desc limit 1;
  if v_last.proposed_by = auth.uid() then raise exception 'The other side has to accept your offer'; end if;
  if not public.is_listable_supplier(q.supplier_id) then raise exception 'This supplier is not available'; end if;
  select m.name into v_bad from jsonb_array_elements(v_last.items) r
    left join public.materials m on m.material_id = (r->>'material_id')::bigint
   where m.material_id is null or not m.is_active limit 1;
  if found then raise exception '% is no longer available', coalesce(v_bad, 'A material'); end if;

  v_order := public.create_order_from_lines(q.contractor_id, q.supplier_id, q.project_id, null, q.delivery_address,
    q.payment_method, 'QT-' || q.quote_id, v_last.items, v_last.delivery_fee, q.quote_id);
  -- Paid at once (FPX) or on credit terms: the supplier has agreed, so work starts now.
  -- Bank transfer waits for the slip, like any other order (report Fig. 4.18).
  if q.payment_method in ('Online Banking', 'Credit Terms (30 days)') then
    perform public.start_processing(v_order);
  end if;
  update public.quotes set status = 'accepted', order_id = v_order where quote_id = p_quote_id returning * into q;
  perform public.quote_event(q, format('QT-%s accepted: order ORD-%s', q.quote_id, v_order),
    case when auth.uid() = q.supplier_id then q.contractor_id else q.supplier_id end, 'quote_accepted', 'QT-' || q.quote_id || ' accepted');
  return v_order;
end;
$$;

create function public.decline_quote(p_quote_id bigint, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare q public.quotes;
begin
  select * into q from public.quotes where quote_id = p_quote_id for update;
  if not found or auth.uid() not in (q.supplier_id, q.contractor_id) then raise exception 'Quote not found'; end if;
  if not public.is_active_user() then raise exception 'Your account cannot make changes right now'; end if;
  if q.status not in ('requested', 'offered', 'countered') then raise exception 'This quote is already %', q.status; end if;
  update public.quotes set status = 'declined' where quote_id = p_quote_id returning * into q;
  perform public.quote_event(q, format('QT-%s declined%s', q.quote_id, coalesce(': ' || nullif(trim(p_reason), ''), '')),
    case when auth.uid() = q.supplier_id then q.contractor_id else q.supplier_id end, 'quote_declined', 'QT-' || q.quote_id || ' declined');
end;
$$;

-- Hours from a quote request to the supplier's first offer, averaged; null when none answered.
create function public.quote_response_hours(p_supplier uuid, p_from date, p_to date) returns numeric
language sql stable security definer set search_path = public as $$
  select round(avg(extract(epoch from (r1.created_at - r0.created_at)) / 3600)::numeric, 1)
  from public.quotes q
  join public.quote_revisions r0 on r0.quote_id = q.quote_id and r0.round = 0
  join public.quote_revisions r1 on r1.quote_id = q.quote_id and r1.round = 1
  where (p_supplier is null or q.supplier_id = p_supplier) and public.in_range(q.created_at, p_from, p_to)
$$;

-- Reports gain the supplier's quote response time.
create or replace function public.report_admin(p_from date default null, p_to date default null) returns jsonb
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
    'quote_response_hours', public.quote_response_hours(null, p_from, p_to),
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

create or replace function public.report_supplier(p_from date default null, p_to date default null) returns jsonb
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
    'quote_response_hours', public.quote_response_hours(v_uid, p_from, p_to),
    'avg_rating', (select avg_rating from public.suppliers where supplier_id = v_uid),
    'rating_count', (select count(*) from public.ratings where supplier_id = v_uid),
    'avg_hours_to_accept', public.avg_hours_to(v_all, 'Processing'),
    'on_time_rate', public.on_time_rate(v_all)
  ) into r;
  return r;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['create_order_from_lines(uuid, uuid, bigint, bigint, text, text, text, jsonb, numeric, bigint)',
    'start_processing(bigint)', 'quote_is_expired(public.quotes)', 'quote_event(public.quotes, text, uuid, text, text)',
    'quote_response_hours(uuid, date, date)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['request_quote(uuid, bigint, text, text, date, jsonb, text)',
    'respond_quote(bigint, jsonb, numeric, integer, date, text)', 'accept_quote(bigint)', 'decline_quote(bigint, text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;
