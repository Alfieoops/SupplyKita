-- Removes data created by the automated tests. Demo accounts and seeded orders are never touched.
-- 1. Orders placed by browser tests (PO numbers starting E2E-) and their procurements.
delete from public.procurements where procurement_id in (select procurement_id from public.orders where po_number like 'E2E-%');
delete from public.orders where po_number like 'E2E-%';
-- 2. Accounts created by database tests (addresses ending @test.supplykita.dev). Their profile,
--    projects, opening hours, materials, orders and ratings go with them through ON DELETE CASCADE.
--    Files they uploaded stay in Storage: Supabase does not allow deleting storage rows from SQL.
delete from auth.users where email like '%@test.supplykita.dev';
-- 3. Notifications about orders that no longer exist (their links would lead nowhere).
delete from public.notifications n
where n.link ~ 'order=ORD-[0-9]+'
  and not exists (select 1 from public.orders o where o.order_id = substring(n.link from 'order=ORD-([0-9]+)')::bigint);
-- 4. Chat messages sent by browser tests (bodies start with "E2E:").
delete from public.messages where body like 'E2E:%';
-- 5. Quotes requested by browser tests (request note starts with "E2E:") and the orders they became.
delete from public.orders where quote_id in (
  select q.quote_id from public.quotes q join public.quote_revisions r on r.quote_id = q.quote_id and r.round = 0 where r.note like 'E2E:%');
delete from public.messages where quote_id in (
  select q.quote_id from public.quotes q join public.quote_revisions r on r.quote_id = q.quote_id and r.round = 0 where r.note like 'E2E:%');
delete from public.quotes where quote_id in (select quote_id from public.quote_revisions where round = 0 and note like 'E2E:%');
-- 6. Order cards whose order was deleted above (their order_id is now empty), then each
--    conversation's last-message time from what is left.
delete from public.messages where kind = 'order_event' and order_id is null;
update public.conversations c set last_message_at = (select max(m.created_at) from public.messages m where m.conversation_id = c.conversation_id);
