-- Messaging functions (FR-A1). Contractors start conversations; placing an order opens one,
-- so a supplier can always write about an order. Order status changes appear as chat cards.

create function public.ensure_conversation(p_supplier uuid, p_contractor uuid) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  insert into public.conversations (supplier_id, contractor_id) values (p_supplier, p_contractor)
  on conflict (supplier_id, contractor_id) do nothing;
  select conversation_id into v_id from public.conversations where supplier_id = p_supplier and contractor_id = p_contractor;
  return v_id;
end;
$$;

create function public.post_event(p_conversation bigint, p_body text, p_order bigint, p_quote bigint, p_kind text) returns void
language sql security definer set search_path = public as $$
  insert into public.messages (conversation_id, kind, body, order_id, quote_id) values (p_conversation, p_kind, p_body, p_order, p_quote);
  update public.conversations set last_message_at = now() where conversation_id = p_conversation;
$$;

create function public.start_conversation(p_supplier_id uuid) returns bigint
language plpgsql security definer set search_path = public as $$
begin
  if public.auth_role() is distinct from 'contractor' or not public.is_active_user() then
    raise exception 'Only contractors can start a conversation with a supplier';
  end if;
  if not public.is_listable_supplier(p_supplier_id) then
    raise exception 'This supplier is not available';
  end if;
  return public.ensure_conversation(p_supplier_id, auth.uid());
end;
$$;

create function public.send_message(p_conversation_id bigint, p_body text, p_attachment_path text default null,
                                    p_order_id bigint default null) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  c public.conversations;
  v_body text := nullif(trim(p_body), '');
  v_id bigint;
begin
  select * into c from public.conversations where conversation_id = p_conversation_id;
  if not found or auth.uid() not in (c.supplier_id, c.contractor_id) then raise exception 'Conversation not found'; end if;
  if not public.is_active_user() then raise exception 'Your account cannot send messages right now'; end if;
  if v_body is null and p_attachment_path is null then raise exception 'Write a message or attach a file'; end if;
  if char_length(v_body) > 2000 then raise exception 'Messages can be at most 2000 characters'; end if;
  if p_attachment_path is not null and p_attachment_path not like p_conversation_id || '/' || auth.uid() || '/%' then
    raise exception 'Upload the attachment first';
  end if;
  if p_order_id is not null and not exists (select 1 from public.orders o where o.order_id = p_order_id
       and o.supplier_id = c.supplier_id and o.contractor_id = c.contractor_id) then
    raise exception 'That order is not between you and this supplier';
  end if;
  insert into public.messages (conversation_id, sender_id, kind, body, attachment_path, order_id)
  values (p_conversation_id, auth.uid(), 'text', v_body, p_attachment_path, p_order_id)
  returning message_id into v_id;
  update public.conversations set last_message_at = now() where conversation_id = p_conversation_id;
  return v_id;
end;
$$;

create function public.mark_conversation_read(p_conversation_id bigint) returns void
language sql security definer set search_path = public as $$
  update public.messages set read_at = now()
  where conversation_id = p_conversation_id and read_at is null and kind = 'text'
    and sender_id is distinct from auth.uid()
    and exists (select 1 from public.conversations c where c.conversation_id = p_conversation_id
                and auth.uid() in (c.supplier_id, c.contractor_id))
$$;

-- A new text message notifies the other side only if they had nothing unread from this
-- conversation, so a burst of messages produces one notification.
create function public.notify_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  c public.conversations;
  v_recipient uuid;
  v_sender_name text;
  v_role_path text;
begin
  if new.kind <> 'text' or public.is_seeding() then return null; end if;
  select * into c from public.conversations where conversation_id = new.conversation_id;
  if new.sender_id = c.supplier_id then
    v_recipient := c.contractor_id; v_role_path := '/contractor/messages?c=';
    select company_name into v_sender_name from public.suppliers where supplier_id = c.supplier_id;
  else
    v_recipient := c.supplier_id; v_role_path := '/supplier/messages?c=';
    select company_name into v_sender_name from public.contractors where contractor_id = c.contractor_id;
  end if;
  if exists (select 1 from public.messages m where m.conversation_id = new.conversation_id and m.kind = 'text'
             and m.sender_id is distinct from v_recipient and m.read_at is null and m.message_id <> new.message_id) then
    return null;
  end if;
  perform public.notify(v_recipient, 'message_received', 'New message from ' || v_sender_name,
    coalesce(left(new.body, 120), 'Sent an attachment'), v_role_path || new.conversation_id);
  return null;
end;
$$;
create trigger messages_notify after insert on public.messages
  for each row execute function public.notify_message();

-- Orders open the pair's conversation and post status cards into it.
create function public.order_chat_events() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_conv bigint := public.ensure_conversation(new.supplier_id, new.contractor_id);
begin
  if public.is_seeding() then return null; end if;
  if tg_op = 'INSERT' then
    perform public.post_event(v_conv, 'ORD-' || new.order_id || ' placed', new.order_id, null, 'order_event');
  elsif new.order_status is distinct from old.order_status then
    perform public.post_event(v_conv, 'ORD-' || new.order_id || ' ' || case new.order_status
      when 'Processing' then 'accepted' when 'Shipped' then 'shipped' when 'Delivered' then 'delivered'
      when 'Cancelled' then 'cancelled' else lower(new.order_status) end, new.order_id, null, 'order_event');
  end if;
  return null;
end;
$$;
create trigger orders_chat_insert after insert on public.orders
  for each row execute function public.order_chat_events();
create trigger orders_chat_status after update of order_status on public.orders
  for each row execute function public.order_chat_events();

-- Existing orders (including the demo seed) get their conversations too.
insert into public.conversations (supplier_id, contractor_id)
select distinct supplier_id, contractor_id from public.orders
on conflict (supplier_id, contractor_id) do nothing;

do $$
declare f text;
begin
  foreach f in array array['ensure_conversation(uuid, uuid)', 'post_event(bigint, text, bigint, bigint, text)',
    'notify_message()', 'order_chat_events()'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['start_conversation(uuid)', 'send_message(bigint, text, text, bigint)', 'mark_conversation_read(bigint)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;
