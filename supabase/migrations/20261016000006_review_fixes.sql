-- Fixes from the Sprint 1 review.

-- 1. Sign-up metadata is client-controlled, so it may only ask for supplier or contractor.
--    Admin accounts need raw_app_meta_data.role = 'admin', which only trusted SQL can set.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_role text := case when new.raw_app_meta_data ->> 'role' = 'admin' then 'admin' else meta ->> 'role' end;
  v_name text := coalesce(nullif(meta ->> 'username', ''), split_part(new.email, '@', 1));
  v_company text := coalesce(nullif(meta ->> 'company_name', ''), v_name);
begin
  if v_role is null or v_role not in ('supplier', 'contractor', 'admin') then
    raise exception 'Sign-up needs a role of supplier or contractor';
  end if;
  if v_role = 'admin' and coalesce(new.raw_app_meta_data ->> 'role', '') <> 'admin' then
    raise exception 'Administrator accounts cannot be created by sign-up';
  end if;

  insert into public.users (user_id, username, email, phone_number, role)
  values (new.id, v_name, new.email, nullif(meta ->> 'phone_number', ''), v_role);

  if v_role = 'supplier' then
    insert into public.suppliers (supplier_id, company_name) values (new.id, v_company);
  elsif v_role = 'contractor' then
    insert into public.contractors (contractor_id, company_name, pic_name) values (new.id, v_company, v_name);
    insert into public.projects (contractor_id, project_name, is_default) values (new.id, 'General / Head Office', true);
  else
    insert into public.admins (admin_id, full_name) values (new.id, v_name);
  end if;
  return new;
end;
$$;

-- Mark the seeded administrator the trusted way.
update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role": "admin"}'
where email = 'admin@supplykita.com';

-- Remove the admin account the review's test created before this fix (test addresses only).
delete from auth.users where email like 'test+admin-%@test.supplykita.dev';

-- 2. Verified details can't be swapped after approval: the SSM number is system-only,
--    and renaming a verified company sends it back to Pending review.
create or replace function public.guard_suppliers_update() returns trigger
language plpgsql as $$
begin
  if public.is_admin() or public.is_trusted_write() then
    return new;
  end if;
  if new.verify_status is distinct from old.verify_status
     or new.ssm_number is distinct from old.ssm_number
     or new.ssm_reviewed_by is distinct from old.ssm_reviewed_by
     or new.ssm_reject_reason is distinct from old.ssm_reject_reason
     or new.ssm_submitted_at is distinct from old.ssm_submitted_at
     or new.ssm_doc_path is distinct from old.ssm_doc_path
     or new.avg_rating is distinct from old.avg_rating then
    raise exception 'Verification and rating fields can only be changed by the system';
  end if;
  if old.verify_status = 'Verified' and new.company_name is distinct from old.company_name then
    new.verify_status := 'Pending';
    new.ssm_reviewed_by := null;
  end if;
  return new;
end;
$$;
