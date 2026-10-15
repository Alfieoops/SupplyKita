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
