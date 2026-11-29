-- TEAM HQ: player playtime requests
-- Run once in Supabase SQL Editor for existing projects.
begin;

create table if not exists public.playtime_requests (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  request_type text not null check (request_type in ('starting_spot','more_playtime','step_down')),
  note text not null default '',
  status text not null default 'pending' check (status in ('pending','approved','declined')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id)
);

create index if not exists playtime_requests_team_created_idx
  on public.playtime_requests(team_id, created_at desc);
create unique index if not exists playtime_requests_one_pending_per_player
  on public.playtime_requests(team_id,user_id) where status='pending';

alter table public.playtime_requests enable row level security;
drop policy if exists playtime_requests_select_members on public.playtime_requests;
drop policy if exists playtime_requests_select_leadership_or_self on public.playtime_requests;
drop policy if exists playtime_requests_insert_self on public.playtime_requests;
drop policy if exists playtime_requests_update_managers on public.playtime_requests;

create policy playtime_requests_select_leadership_or_self on public.playtime_requests
for select to authenticated using (
  user_id = auth.uid() or public.is_team_manager(team_id)
);
create policy playtime_requests_insert_self on public.playtime_requests
for insert to authenticated with check (
  user_id=auth.uid() and status='pending' and reviewed_by is null
  and public.is_team_member(team_id)
);
create policy playtime_requests_update_managers on public.playtime_requests
for update to authenticated using (public.is_team_manager(team_id))
with check (public.is_team_manager(team_id));
grant select, insert, update on public.playtime_requests to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname='supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='playtime_requests') then
    alter publication supabase_realtime add table public.playtime_requests;
  end if;
end $$;

notify pgrst, 'reload schema';
commit;
