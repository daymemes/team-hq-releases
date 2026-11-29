-- Automated replay imports and team match history.
-- Safe to apply more than once; existing TEAM HQ data is preserved.

begin;

create table if not exists public.team_matches (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  ballchasing_replay_id text not null,
  local_sha256 text,
  replay_url text not null,
  title text not null default 'Rocket League match',
  match_date timestamptz,
  playlist_id text,
  playlist_name text,
  map_name text,
  duration integer,
  overtime boolean not null default false,
  team_size integer,
  blue_name text,
  orange_name text,
  blue_goals integer,
  orange_goals integer,
  our_team_color text check (our_team_color in ('blue','orange')),
  our_goals integer,
  opponent_goals integer,
  result text not null default 'unknown' check (result in ('win','loss','unknown')),
  opponent_name text not null default 'Unknown opponent',
  imported_by uuid not null references auth.users(id),
  raw_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint team_matches_team_replay_unique unique(team_id, ballchasing_replay_id),
  constraint team_matches_team_hash_unique unique(team_id, local_sha256)
);

create index if not exists team_matches_team_date_idx
  on public.team_matches(team_id, match_date desc nulls last);
create index if not exists team_matches_opponent_idx
  on public.team_matches(team_id, lower(opponent_name));

alter table public.team_matches enable row level security;
drop policy if exists team_matches_select_members on public.team_matches;
drop policy if exists team_matches_insert_members on public.team_matches;
drop policy if exists team_matches_update_managers on public.team_matches;
drop policy if exists team_matches_delete_managers on public.team_matches;

create policy team_matches_select_members on public.team_matches
for select to authenticated using (public.is_team_member(team_id));

create policy team_matches_insert_members on public.team_matches
for insert to authenticated with check (
  imported_by = auth.uid() and public.is_team_member(team_id)
);

create policy team_matches_update_managers on public.team_matches
for update to authenticated using (public.is_team_manager(team_id))
with check (public.is_team_manager(team_id));

create policy team_matches_delete_managers on public.team_matches
for delete to authenticated using (public.is_team_manager(team_id));

grant select, insert, update, delete on public.team_matches to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname='supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname='supabase_realtime' and schemaname='public' and tablename='team_matches'
     ) then
    alter publication supabase_realtime add table public.team_matches;
  end if;
end $$;

notify pgrst, 'reload schema';
commit;
