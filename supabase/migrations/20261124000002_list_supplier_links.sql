-- The caller's links with the other side's company name (suppliers cannot read contractor rows,
-- and a pending supplier is not in the contractor's directory yet).
create function public.list_supplier_links()
returns table (link_id bigint, contractor_id uuid, contractor_company text, supplier_id uuid, supplier_company text,
               invited_email text, status text, created_at timestamptz, responded_at timestamptz)
language sql stable security definer set search_path = public as $$
  select l.link_id, l.contractor_id, c.company_name, l.supplier_id, s.company_name,
         l.invited_email, l.status, l.created_at, l.responded_at
  from public.supplier_links l
  join public.contractors c on c.contractor_id = l.contractor_id
  left join public.suppliers s on s.supplier_id = l.supplier_id
  where auth.uid() in (l.contractor_id, l.supplier_id)
  order by l.created_at desc
$$;
revoke execute on function public.list_supplier_links() from public, anon;
grant execute on function public.list_supplier_links() to authenticated;
