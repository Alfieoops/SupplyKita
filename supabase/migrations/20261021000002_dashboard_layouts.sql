-- Customisable dashboards: each user's widget order and visibility, readable only by them and
-- written only through save_dashboard_layout. Widget ids are not listed here; the app ignores
-- ids it doesn't know, so new widgets need no migration.

create table public.dashboard_layouts (
  user_id uuid primary key references public.users on delete cascade,
  layout jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.dashboard_layouts enable row level security;
create policy dashboard_layouts_select on public.dashboard_layouts for select to authenticated
  using (user_id = auth.uid());

create function public.save_dashboard_layout(p_layout jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.is_active_user() then
    raise exception 'Your account cannot make changes right now';
  end if;
  if p_layout is null or jsonb_typeof(p_layout) <> 'array' or jsonb_array_length(p_layout) not between 1 and 50
     or exists (select 1 from jsonb_array_elements(p_layout) e
                where jsonb_typeof(e) <> 'object' or jsonb_typeof(e->'id') is distinct from 'string'
                   or char_length(e->>'id') not between 1 and 50 or jsonb_typeof(e->'visible') is distinct from 'boolean') then
    raise exception 'The layout must list each widget with whether it is shown';
  end if;
  if (select count(distinct e->>'id') from jsonb_array_elements(p_layout) e) <> jsonb_array_length(p_layout) then
    raise exception 'Each widget can appear only once';
  end if;
  insert into public.dashboard_layouts (user_id, layout, updated_at) values (auth.uid(), p_layout, now())
  on conflict (user_id) do update set layout = excluded.layout, updated_at = now();
end;
$$;
revoke execute on function public.save_dashboard_layout(jsonb) from public, anon;
grant execute on function public.save_dashboard_layout(jsonb) to authenticated;

-- The project owner is the administrator.
update public.users set username = 'Mohammad Alfian' where email = 'admin@supplykita.com';
update public.admins set full_name = 'Mohammad Alfian'
 where admin_id = (select user_id from public.users where email = 'admin@supplykita.com');
