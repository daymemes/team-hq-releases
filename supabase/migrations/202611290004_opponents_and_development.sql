-- Opponent scouting and player development.
-- Opponent records are maintained automatically from imported match results.

begin;

create table if not exists public.team_opponents (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  name text not null,
  opponent_key text generated always as (lower(btrim(name))) stored,
  scouting_notes text not null default '',
  match_count integer not null default 0,
  wins integer not null default 0,
  losses integer not null default 0,
  last_seen_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint team_opponents_team_key_unique unique(team_id, opponent_key)
);

create index if not exists team_opponents_team_last_seen_idx
  on public.team_opponents(team_id, last_seen_at desc nulls last);

alter table public.team_opponents enable row level security;
drop policy if exists team_opponents_select_members on public.team_opponents;
drop policy if exists team_opponents_insert_managers on public.team_opponents;
drop policy if exists team_opponents_update_managers on public.team_opponents;
drop policy if exists team_opponents_delete_managers on public.team_opponents;

create policy team_opponents_select_members on public.team_opponents
for select to authenticated using (public.is_team_member(team_id));
create policy team_opponents_insert_managers on public.team_opponents
for insert to authenticated with check (public.is_team_manager(team_id));
create policy team_opponents_update_managers on public.team_opponents
for update to authenticated using (public.is_team_manager(team_id))
with check (public.is_team_manager(team_id));
create policy team_opponents_delete_managers on public.team_opponents
for delete to authenticated using (public.is_team_manager(team_id));
grant select, insert, update, delete on public.team_opponents to authenticated;

create or replace function public.track_team_opponent_from_match()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if new.our_team_color is null
     or new.opponent_name is null
     or lower(btrim(new.opponent_name)) in ('unknown opponent','unmatched teams','') then
    return new;
  end if;

  insert into public.team_opponents(
    team_id, name, match_count, wins, losses, last_seen_at, created_by, updated_at
  ) values (
    new.team_id, btrim(new.opponent_name), 1,
    case when new.result='win' then 1 else 0 end,
    case when new.result='loss' then 1 else 0 end,
    coalesce(new.match_date, now()), new.imported_by, now()
  )
  on conflict (team_id, opponent_key) do update set
    match_count = public.team_opponents.match_count + 1,
    wins = public.team_opponents.wins + case when new.result='win' then 1 else 0 end,
    losses = public.team_opponents.losses + case when new.result='loss' then 1 else 0 end,
    last_seen_at = greatest(coalesce(public.team_opponents.last_seen_at, '-infinity'::timestamptz), coalesce(new.match_date, now())),
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists team_matches_track_opponent on public.team_matches;
create trigger team_matches_track_opponent
after insert on public.team_matches
for each row execute function public.track_team_opponent_from_match();

create table if not exists public.team_development_goals (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  player_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  details text not null default '',
  focus_area text not null default 'General',
  status text not null default 'planned' check (status in ('planned','in_progress','completed')),
  due_at timestamptz,
  coach_feedback text not null default '',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists team_development_goals_player_idx
  on public.team_development_goals(team_id, player_id, created_at desc);

alter table public.team_development_goals enable row level security;
drop policy if exists development_goals_select_self_or_managers on public.team_development_goals;
drop policy if exists development_goals_insert_managers on public.team_development_goals;
drop policy if exists development_goals_update_managers on public.team_development_goals;
drop policy if exists development_goals_delete_managers on public.team_development_goals;

create policy development_goals_select_self_or_managers on public.team_development_goals
for select to authenticated using (
  player_id = auth.uid() or public.is_team_manager(team_id)
);
create policy development_goals_insert_managers on public.team_development_goals
for insert to authenticated with check (
  created_by = auth.uid()
  and public.is_team_manager(team_id)
  and public.is_team_member(team_id)
  and exists (select 1 from public.team_members m where m.team_id=team_development_goals.team_id and m.user_id=team_development_goals.player_id)
);
create policy development_goals_update_managers on public.team_development_goals
for update to authenticated using (public.is_team_manager(team_id))
with check (public.is_team_manager(team_id));
create policy development_goals_delete_managers on public.team_development_goals
for delete to authenticated using (public.is_team_manager(team_id));
grant select, insert, update, delete on public.team_development_goals to authenticated;

create or replace function public.update_my_development_status(goal_id uuid, new_status text)
returns void
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  goal_row public.team_development_goals%rowtype;
begin
  if auth.uid() is null then raise exception 'You must be signed in.'; end if;
  if new_status not in ('planned','in_progress','completed') then
    raise exception 'Invalid development status.';
  end if;
  select * into goal_row from public.team_development_goals where id=goal_id;
  if not found then raise exception 'Development goal not found.'; end if;
  if goal_row.player_id <> auth.uid() or not public.is_team_member(goal_row.team_id) then
    raise exception 'You can only update your own development progress.';
  end if;
  update public.team_development_goals
  set status=new_status, updated_at=now()
  where id=goal_id;
end;
$$;

revoke all on function public.update_my_development_status(uuid,text) from public;
grant execute on function public.update_my_development_status(uuid,text) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname='supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='team_opponents') then
      alter publication supabase_realtime add table public.team_opponents;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='team_development_goals') then
      alter publication supabase_realtime add table public.team_development_goals;
    end if;
  end if;
end $$;

notify pgrst, 'reload schema';
commit;
