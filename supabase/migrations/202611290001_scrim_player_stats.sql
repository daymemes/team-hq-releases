-- TEAM HQ player stat history. Run once in the Supabase SQL Editor.
create table if not exists public.scrim_player_stats (
 id uuid primary key default gen_random_uuid(),
 team_id uuid not null references public.teams(id) on delete cascade,
 event_id uuid not null references public.team_events(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 goals integer not null default 0 check (goals between 0 and 99),
 assists integer not null default 0 check (assists between 0 and 99),
 saves integer not null default 0 check (saves between 0 and 99),
 shots integer not null default 0 check (shots between 0 and 99),
 score numeric(7,2),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 constraint scrim_player_stats_event_player_unique unique(event_id,user_id)
);
create index if not exists scrim_player_stats_team_event_idx on public.scrim_player_stats(team_id,event_id);
alter table public.scrim_player_stats enable row level security;
drop policy if exists "Team members can view scrim player stats" on public.scrim_player_stats;
create policy "Team members can view scrim player stats" on public.scrim_player_stats for select to authenticated using (
 exists(select 1 from public.team_members tm where tm.team_id=scrim_player_stats.team_id and tm.user_id=auth.uid())
);
drop policy if exists "Managers can add scrim player stats" on public.scrim_player_stats;
create policy "Managers can add scrim player stats" on public.scrim_player_stats for insert to authenticated with check (
 created_by=auth.uid()
 and exists(select 1 from public.team_members m where m.team_id=scrim_player_stats.team_id and m.user_id=auth.uid() and m.role in ('captain','coach'))
 and exists(select 1 from public.team_members p where p.team_id=scrim_player_stats.team_id and p.user_id=scrim_player_stats.user_id)
 and exists(select 1 from public.team_events e where e.id=scrim_player_stats.event_id and e.team_id=scrim_player_stats.team_id and e.event_type='scrim')
);
drop policy if exists "Managers can update scrim player stats" on public.scrim_player_stats;
create policy "Managers can update scrim player stats" on public.scrim_player_stats for update to authenticated using (
 exists(select 1 from public.team_members m where m.team_id=scrim_player_stats.team_id and m.user_id=auth.uid() and m.role in ('captain','coach'))
) with check (
 exists(select 1 from public.team_members m where m.team_id=scrim_player_stats.team_id and m.user_id=auth.uid() and m.role in ('captain','coach'))
 and exists(select 1 from public.team_members p where p.team_id=scrim_player_stats.team_id and p.user_id=scrim_player_stats.user_id)
 and exists(select 1 from public.team_events e where e.id=scrim_player_stats.event_id and e.team_id=scrim_player_stats.team_id and e.event_type='scrim')
);
drop policy if exists "Managers can delete scrim player stats" on public.scrim_player_stats;
create policy "Managers can delete scrim player stats" on public.scrim_player_stats for delete to authenticated using (
 exists(select 1 from public.team_members m where m.team_id=scrim_player_stats.team_id and m.user_id=auth.uid() and m.role in ('captain','coach'))
);
grant select,insert,update,delete on public.scrim_player_stats to authenticated;
notify pgrst,'reload schema';
