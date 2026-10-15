-- Material ids 1–999 are reserved for the seed. Early test runs created rows in that
-- range before the seed existed, which made the seed skip materials 3 and 6.
delete from public.materials
where material_id < 1000 and supplier_id::text not like '00000000-0000-0000-0000-%';

select setval(pg_get_serial_sequence('public.materials', 'material_id'),
              greatest((select coalesce(max(material_id), 0) from public.materials), 999));
