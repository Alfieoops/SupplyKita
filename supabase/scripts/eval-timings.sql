-- Evaluation timings (Objective 3) for orders placed and quotes requested between :from and :to
-- (Malaysian calendar dates, inclusive). Test data and the seeded demo orders are left out.
-- scripts/eval-timings.ts substitutes the two dates before running this.
with real_orders as (
  select o.* from public.orders o
  join auth.users cu on cu.id = o.contractor_id
  join auth.users su on su.id = o.supplier_id
  where (o.order_date at time zone 'Asia/Kuching')::date between ':from'::date and ':to'::date
    and o.po_number not like 'E2E-%' and o.order_id not between 1033 and 1042
    and cu.email not like '%@test.supplykita.dev' and su.email not like '%@test.supplykita.dev'
),
real_quotes as (
  select q.*, r0.created_at as requested_at,
         (select max(round) from public.quote_revisions r where r.quote_id = q.quote_id) as rounds
  from public.quotes q
  join public.quote_revisions r0 on r0.quote_id = q.quote_id and r0.round = 0
  join auth.users cu on cu.id = q.contractor_id
  join auth.users su on su.id = q.supplier_id
  where (r0.created_at at time zone 'Asia/Kuching')::date between ':from'::date and ':to'::date
    and coalesce(r0.note, '') not like 'E2E:%'
    and cu.email not like '%@test.supplykita.dev' and su.email not like '%@test.supplykita.dev'
)
select 'order' as kind, 'ORD-' || o.order_id as ref, o.contractor_company as contractor, o.supplier_company as supplier,
       p.changed_at as started, a.changed_at as accepted, d.changed_at as delivered,
       round(extract(epoch from (a.changed_at - p.changed_at)) / 60)::int as minutes_to_accept, null::int as rounds
from real_orders o
left join public.order_status_history p on p.order_id = o.order_id and p.status = 'Pending'
left join public.order_status_history a on a.order_id = o.order_id and a.status = 'Processing'
left join public.order_status_history d on d.order_id = o.order_id and d.status = 'Delivered'
where o.quote_id is null
union all
-- A quote row runs from the request to agreement (its order being created), then to that order's delivery.
select 'quote', 'QT-' || q.quote_id || coalesce(' / ORD-' || o.order_id, ''), c.company_name, s.company_name,
       q.requested_at, o.order_date, d.changed_at,
       round(extract(epoch from (o.order_date - q.requested_at)) / 60)::int, q.rounds
from real_quotes q
join public.contractors c on c.contractor_id = q.contractor_id
join public.suppliers s on s.supplier_id = q.supplier_id
left join public.orders o on o.order_id = q.order_id
left join public.order_status_history d on d.order_id = o.order_id and d.status = 'Delivered'
order by started;
