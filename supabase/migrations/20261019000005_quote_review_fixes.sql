-- Review fixes: a material may appear once per quote request (duplicates multiplied the
-- order), and accepting a bank-transfer quote checks stock like checkout does.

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

create or replace function public.accept_quote(p_quote_id bigint) returns bigint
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
  -- Bank transfer doesn't take stock yet, but must not promise goods the supplier hasn't got.
  if q.payment_method = 'Bank Transfer' then
    select format('%s: only %s %s available', m.name, m.stock_level, m.uom) into v_bad
    from jsonb_array_elements(v_last.items) r join public.materials m on m.material_id = (r->>'material_id')::bigint
    where m.stock_level < (r->>'quantity')::int limit 1;
    if found then raise exception '%', v_bad; end if;
  end if;
  update public.quotes set status = 'accepted', order_id = v_order where quote_id = p_quote_id returning * into q;
  perform public.quote_event(q, format('QT-%s accepted: order ORD-%s', q.quote_id, v_order),
    case when auth.uid() = q.supplier_id then q.contractor_id else q.supplier_id end, 'quote_accepted', 'QT-' || q.quote_id || ' accepted');
  return v_order;
end;
$$;
