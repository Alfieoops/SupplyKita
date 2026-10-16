-- A price is checked after rounding to sen, so RM 0.004 is refused instead of being stored as RM 0.00
-- (which later failed with a raw constraint error when the quote was accepted).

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
     or (x.target_price is not null and (round(x.target_price, 2) <= 0 or x.target_price > 10000000));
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
  where x.unit_price is null or round(x.unit_price, 2) <= 0 or x.unit_price > 10000000;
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
