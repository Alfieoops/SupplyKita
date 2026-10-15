-- SSM verification (report FR-S1 / FR-A3). Both functions run as the database owner,
-- check the caller themselves, and mark the write as trusted for the column guards.

create function public.submit_ssm(p_ssm_number text, p_doc_path text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.auth_role() is distinct from 'supplier' or not public.is_active_user() then
    raise exception 'Only an active supplier can submit SSM documents';
  end if;
  if coalesce(trim(p_ssm_number), '') = '' then
    raise exception 'Enter your SSM registration number';
  end if;
  if p_doc_path is null or split_part(p_doc_path, '/', 1) <> auth.uid()::text then
    raise exception 'Upload your SSM certificate first';
  end if;
  perform set_config('supplykita.trusted', 'on', true);
  update public.suppliers
     set ssm_number = trim(p_ssm_number), ssm_doc_path = p_doc_path, verify_status = 'Pending',
         ssm_submitted_at = now(), ssm_reject_reason = null, ssm_reviewed_by = null
   where supplier_id = auth.uid();
end;
$$;

create function public.review_ssm(p_supplier_id uuid, p_approve boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() or not public.is_active_user() then
    raise exception 'Only an administrator can review SSM documents';
  end if;
  if not p_approve and coalesce(trim(p_reason), '') = '' then
    raise exception 'Give a reason when rejecting a supplier';
  end if;
  perform set_config('supplykita.trusted', 'on', true);
  update public.suppliers
     set verify_status = case when p_approve then 'Verified' else 'Rejected' end,
         ssm_reject_reason = case when p_approve then null else trim(p_reason) end,
         ssm_reviewed_by = auth.uid()
   where supplier_id = p_supplier_id;
  if not found then raise exception 'Supplier not found'; end if;
end;
$$;

revoke execute on function public.submit_ssm(text, text) from anon;
revoke execute on function public.review_ssm(uuid, boolean, text) from anon;
