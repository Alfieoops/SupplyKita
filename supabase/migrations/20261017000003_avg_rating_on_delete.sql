-- Recompute suppliers.avg_rating when a rating disappears too (e.g. an order or account is
-- deleted), not only when one is added.
create or replace function public.refresh_avg_rating() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_supplier uuid := coalesce(new.supplier_id, old.supplier_id);
begin
  perform set_config('supplykita.trusted', 'on', true);
  update public.suppliers
     set avg_rating = (select round(avg(score), 2) from public.ratings where supplier_id = v_supplier)
   where supplier_id = v_supplier;
  return null;
end;
$$;
drop trigger ratings_refresh_avg on public.ratings;
create trigger ratings_refresh_avg after insert or delete on public.ratings
  for each row execute function public.refresh_avg_rating();
revoke execute on function public.refresh_avg_rating() from public, anon, authenticated;
