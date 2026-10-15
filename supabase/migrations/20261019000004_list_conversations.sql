-- The caller's conversations with both company names, the last message and their unread count.
-- Companies come from here because each side can't read the other's profile row.
create function public.list_conversations()
returns table (conversation_id bigint, supplier_id uuid, contractor_id uuid, supplier_company text, contractor_company text,
               last_message_at timestamptz, last_body text, unread int)
language sql stable security definer set search_path = public as $$
  select c.conversation_id, c.supplier_id, c.contractor_id, s.company_name, k.company_name, c.last_message_at,
         (select coalesce(m.body, 'Attachment') from public.messages m where m.conversation_id = c.conversation_id
           order by m.message_id desc limit 1),
         (select count(*)::int from public.messages m where m.conversation_id = c.conversation_id and m.kind = 'text'
           and m.read_at is null and m.sender_id is distinct from auth.uid())
  from public.conversations c
  join public.suppliers s on s.supplier_id = c.supplier_id
  join public.contractors k on k.contractor_id = c.contractor_id
  where auth.uid() in (c.supplier_id, c.contractor_id)
  order by c.last_message_at desc nulls last, c.conversation_id desc
$$;
revoke execute on function public.list_conversations() from public, anon;
grant execute on function public.list_conversations() to authenticated;
