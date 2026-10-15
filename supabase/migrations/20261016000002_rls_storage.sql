-- Row-Level Security and storage. "Own" means the row belongs to auth.uid();
-- every write also needs an Active account.

alter table public.users enable row level security;
alter table public.admins enable row level security;
alter table public.suppliers enable row level security;
alter table public.supplier_hours enable row level security;
alter table public.contractors enable row level security;
alter table public.projects enable row level security;
alter table public.materials enable row level security;

-- Trusted server code (security definer RPCs and triggers) sets this flag for the
-- current transaction so the column guards below let it through.
create function public.is_trusted_write() returns boolean
language sql stable as $$
  select coalesce(current_setting('supplykita.trusted', true), '') = 'on'
$$;

-- users -----------------------------------------------------------------------
create policy users_select on public.users for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy users_update on public.users for update to authenticated
  using ((user_id = auth.uid() or public.is_admin()) and public.is_active_user())
  with check ((user_id = auth.uid() or public.is_admin()) and public.is_active_user());

create function public.guard_users_update() returns trigger
language plpgsql as $$
begin
  if not public.is_admin() and not public.is_trusted_write()
     and (new.role is distinct from old.role or new.status is distinct from old.status
          or new.email is distinct from old.email) then
    raise exception 'Only an administrator can change role, status or email';
  end if;
  return new;
end;
$$;
create trigger users_guard before update on public.users
  for each row execute function public.guard_users_update();

-- admins ----------------------------------------------------------------------
create policy admins_select on public.admins for select to authenticated
  using (admin_id = auth.uid() or public.is_admin());
create policy admins_write on public.admins for all to authenticated
  using (public.is_admin() and public.is_active_user())
  with check (public.is_admin() and public.is_active_user());

-- suppliers -------------------------------------------------------------------
create policy suppliers_select on public.suppliers for select to authenticated
  using (supplier_id = auth.uid() or public.is_admin() or verify_status = 'Verified');
create policy suppliers_update on public.suppliers for update to authenticated
  using ((supplier_id = auth.uid() or public.is_admin()) and public.is_active_user())
  with check ((supplier_id = auth.uid() or public.is_admin()) and public.is_active_user());

create function public.guard_suppliers_update() returns trigger
language plpgsql as $$
begin
  if not public.is_admin() and not public.is_trusted_write()
     and (new.verify_status is distinct from old.verify_status
          or new.ssm_reviewed_by is distinct from old.ssm_reviewed_by
          or new.ssm_reject_reason is distinct from old.ssm_reject_reason
          or new.ssm_submitted_at is distinct from old.ssm_submitted_at
          or new.ssm_doc_path is distinct from old.ssm_doc_path
          or new.avg_rating is distinct from old.avg_rating) then
    raise exception 'Verification and rating fields can only be changed by the system';
  end if;
  return new;
end;
$$;
create trigger suppliers_guard before update on public.suppliers
  for each row execute function public.guard_suppliers_update();

-- supplier_hours ----------------------------------------------------------------
create policy supplier_hours_select on public.supplier_hours for select to authenticated
  using (
    supplier_id = auth.uid() or public.is_admin()
    or exists (select 1 from public.suppliers s
               where s.supplier_id = supplier_hours.supplier_id and s.verify_status = 'Verified')
  );
create policy supplier_hours_write on public.supplier_hours for all to authenticated
  using (supplier_id = auth.uid() and public.is_active_user())
  with check (supplier_id = auth.uid() and public.is_active_user());

-- contractors -------------------------------------------------------------------
create policy contractors_select on public.contractors for select to authenticated
  using (contractor_id = auth.uid() or public.is_admin());
create policy contractors_update on public.contractors for update to authenticated
  using (contractor_id = auth.uid() and public.is_active_user())
  with check (contractor_id = auth.uid() and public.is_active_user());

-- projects ----------------------------------------------------------------------
create policy projects_select on public.projects for select to authenticated
  using (contractor_id = auth.uid() or public.is_admin());
create policy projects_write on public.projects for all to authenticated
  using (contractor_id = auth.uid() and public.is_active_user())
  with check (contractor_id = auth.uid() and public.is_active_user());

-- materials ---------------------------------------------------------------------
create policy materials_select on public.materials for select to authenticated
  using (
    supplier_id = auth.uid() or public.is_admin()
    or (is_active and exists (
      select 1 from public.suppliers s join public.users u on u.user_id = s.supplier_id
      where s.supplier_id = materials.supplier_id and s.verify_status = 'Verified' and u.status = 'Active'))
  );
create policy materials_write on public.materials for all to authenticated
  using (supplier_id = auth.uid() and public.is_active_user())
  with check (supplier_id = auth.uid() and public.is_active_user());

-- storage -----------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('ssm-docs', 'ssm-docs', false, 5242880, array['application/pdf', 'image/jpeg', 'image/png']),
  ('material-images', 'material-images', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']);

create policy ssm_docs_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'ssm-docs' and (storage.foldername(name))[1] = auth.uid()::text and public.is_active_user());
create policy ssm_docs_select on storage.objects for select to authenticated
  using (bucket_id = 'ssm-docs' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

create policy material_images_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'material-images' and (storage.foldername(name))[1] = auth.uid()::text and public.is_active_user());
create policy material_images_update on storage.objects for update to authenticated
  using (bucket_id = 'material-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy material_images_delete on storage.objects for delete to authenticated
  using (bucket_id = 'material-images' and (storage.foldername(name))[1] = auth.uid()::text);
