-- Deletes accounts created by the automated tests (addresses ending @test.supplykita.dev).
-- Their profile, supplier/contractor rows, projects, opening hours and materials go with
-- them through ON DELETE CASCADE. The 10 demo accounts are never touched.
-- Files they uploaded stay in Storage: Supabase does not allow deleting storage rows from SQL.
delete from auth.users where email like '%@test.supplykita.dev';
