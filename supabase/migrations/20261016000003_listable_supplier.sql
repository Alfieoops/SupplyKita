-- The catalogue policy must check the supplier's account status, but contractors cannot
-- read other people's users rows. Answer the question in one trusted function instead.
create function public.is_listable_supplier(p_supplier_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.suppliers s join public.users u on u.user_id = s.supplier_id
    where s.supplier_id = p_supplier_id and s.verify_status = 'Verified' and u.status = 'Active')
$$;

drop policy materials_select on public.materials;
create policy materials_select on public.materials for select to authenticated
  using (supplier_id = auth.uid() or public.is_admin() or (is_active and public.is_listable_supplier(supplier_id)));
