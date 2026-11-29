-- TEAM HQ complete Supabase setup
-- Safe to re-run. Preserves existing rows; standardizes app tables, RPCs, RLS and avatar storage.
-- Run the entire file in Supabase Dashboard -> SQL Editor as the project owner.

begin;

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Core identity and team tables
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null default 'Player',
  rl_username text,
  current_rank text,
  peak_rank text,
  avatar_url text,
  bio text not null default '',
  created_at timestamptz not null default now()
);

alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists rl_username text;
alter table public.profiles add column if not exists current_rank text;
alter table public.profiles add column if not exists peak_rank text;
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists bio text not null default '';
alter table public.profiles add column if not exists created_at timestamptz not null default now();
update public.profiles set username = 'Player' where username is null or btrim(username) = '';
alter table public.profiles alter column username set default 'Player';

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.teams add column if not exists created_by uuid references auth.users(id);
alter table public.teams add column if not exists created_at timestamptz not null default now();

create table if not exists public.team_members (
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'player',
  availability text not null default 'unavailable',
  is_starter boolean not null default false,
  lineup_position integer,
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);
alter table public.team_members add column if not exists role text not null default 'player';
alter table public.team_members add column if not exists availability text not null default 'unavailable';
alter table public.team_members add column if not exists is_starter boolean not null default false;
alter table public.team_members add column if not exists lineup_position integer;
alter table public.team_members add column if not exists joined_at timestamptz not null default now();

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
create index if not exists playtime_requests_team_created_idx on public.playtime_requests(team_id, created_at desc);
create unique index if not exists playtime_requests_one_pending_per_player
  on public.playtime_requests(team_id,user_id) where status='pending';

-- ---------------------------------------------------------------------------
-- Invites, schedule, tasks, announcements, notes and availability
-- ---------------------------------------------------------------------------

create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  code text not null unique,
  role text not null default 'player',
  expires_at timestamptz not null,
  max_uses integer,
  uses integer not null default 0,
  revoked boolean not null default false,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.invitations add column if not exists role text not null default 'player';
alter table public.invitations add column if not exists max_uses integer;
alter table public.invitations add column if not exists uses integer not null default 0;
alter table public.invitations add column if not exists revoked boolean not null default false;
alter table public.invitations add column if not exists created_by uuid references auth.users(id);
alter table public.invitations add column if not exists created_at timestamptz not null default now();

create table if not exists public.team_events (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  title text not null,
  description text not null default '',
  event_type text not null default 'scrim',
  starts_at timestamptz not null,
  ends_at timestamptz,
  opponent text not null default '',
  location text not null default '',
  status text not null default 'scheduled',
  result text not null default '',
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.team_events add column if not exists description text not null default '';
alter table public.team_events add column if not exists event_type text not null default 'scrim';
alter table public.team_events add column if not exists ends_at timestamptz;
alter table public.team_events add column if not exists opponent text not null default '';
alter table public.team_events add column if not exists location text not null default '';
alter table public.team_events add column if not exists status text not null default 'scheduled';
alter table public.team_events add column if not exists result text not null default '';
alter table public.team_events add column if not exists created_by uuid default auth.uid() references auth.users(id);
alter table public.team_events add column if not exists created_at timestamptz not null default now();
alter table public.team_events alter column event_type set default 'scrim';
alter table public.team_events alter column created_by set default auth.uid();
update public.team_events set created_by = auth.uid() where created_by is null;

create table if not exists public.team_tasks (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  title text not null,
  description text not null default '',
  assigned_to uuid references auth.users(id) on delete set null,
  due_at timestamptz,
  completed boolean not null default false,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.team_tasks add column if not exists description text not null default '';
alter table public.team_tasks add column if not exists assigned_to uuid references auth.users(id) on delete set null;
alter table public.team_tasks add column if not exists due_at timestamptz;
alter table public.team_tasks add column if not exists completed boolean not null default false;
alter table public.team_tasks add column if not exists created_by uuid default auth.uid() references auth.users(id);
alter table public.team_tasks add column if not exists created_at timestamptz not null default now();
alter table public.team_tasks alter column created_by set default auth.uid();

create table if not exists public.team_announcements (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  title text not null,
  body text not null,
  pinned boolean not null default false,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.team_announcements add column if not exists body text not null default '';
alter table public.team_announcements add column if not exists pinned boolean not null default false;
alter table public.team_announcements add column if not exists created_by uuid default auth.uid() references auth.users(id);
alter table public.team_announcements add column if not exists created_at timestamptz not null default now();
alter table public.team_announcements alter column created_by set default auth.uid();

create table if not exists public.member_notes (
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  notes text not null default '',
  updated_at timestamptz not null default now(),
  primary key (team_id, user_id)
);
alter table public.member_notes add column if not exists notes text not null default '';
alter table public.member_notes add column if not exists updated_at timestamptz not null default now();

create table if not exists public.weekly_availability_slots (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  day date not null,
  start_time time not null,
  end_time time not null,
  status text not null default 'available',
  note text not null default '',
  created_at timestamptz not null default now(),
  constraint weekly_availability_slots_valid_day check (day >= week_start and day < week_start + 7),
  constraint weekly_availability_slots_valid_time check (end_time > start_time),
  constraint weekly_availability_slots_valid_status check (status in ('available','limited'))
);
alter table public.weekly_availability_slots add column if not exists note text not null default '';
alter table public.weekly_availability_slots add column if not exists created_at timestamptz not null default now();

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
alter table public.scrim_player_stats add column if not exists score numeric(7,2);
alter table public.team_members add column if not exists lineup_position integer;

-- ---------------------------------------------------------------------------
-- Normalize checks and indexes. The schedule UI uses these event type values.
-- ---------------------------------------------------------------------------

alter table public.team_members drop constraint if exists team_members_role_check;
alter table public.team_members add constraint team_members_role_check
  check (role in ('captain','player','substitute','coach'));
alter table public.team_members drop constraint if exists team_members_availability_check;
alter table public.team_members add constraint team_members_availability_check
  check (availability in ('available','unavailable','limited'));
alter table public.team_members drop constraint if exists team_members_lineup_position_valid;
alter table public.team_members add constraint team_members_lineup_position_valid
  check (lineup_position is null or lineup_position between 0 and 2);

alter table public.invitations drop constraint if exists invitations_role_check;
alter table public.invitations add constraint invitations_role_check
  check (role in ('player','substitute','coach'));
alter table public.invitations drop constraint if exists invitations_max_uses_check;
alter table public.invitations add constraint invitations_max_uses_check
  check (max_uses is null or max_uses > 0);
alter table public.invitations drop constraint if exists invitations_uses_check;
alter table public.invitations add constraint invitations_uses_check check (uses >= 0);

alter table public.team_events drop constraint if exists team_events_event_type_check;
alter table public.team_events add constraint team_events_event_type_check
  check (event_type in ('scrim','tournament','match','meeting','other','replay_review','tournament_day'));
alter table public.team_events drop constraint if exists team_events_status_check;
alter table public.team_events add constraint team_events_status_check
  check (status in ('scheduled','completed','cancelled'));

alter table public.weekly_availability_slots drop constraint if exists weekly_availability_slots_valid_day;
alter table public.weekly_availability_slots add constraint weekly_availability_slots_valid_day
  check (day >= week_start and day < week_start + 7);
alter table public.weekly_availability_slots drop constraint if exists weekly_availability_slots_valid_time;
alter table public.weekly_availability_slots add constraint weekly_availability_slots_valid_time
  check (end_time > start_time);
alter table public.weekly_availability_slots drop constraint if exists weekly_availability_slots_valid_status;
alter table public.weekly_availability_slots add constraint weekly_availability_slots_valid_status
  check (status in ('available','limited'));

-- Keep existing starters, but give the first three stable lineup positions.
with ranked_starters as (
  select ctid, row_number() over (partition by team_id order by joined_at, user_id) as position
  from public.team_members
  where is_starter = true
)
update public.team_members tm
set is_starter = ranked_starters.position <= 3,
    lineup_position = case when ranked_starters.position <= 3 then (ranked_starters.position - 1)::integer else null end
from ranked_starters
where tm.ctid = ranked_starters.ctid;

create unique index if not exists team_members_team_user_uidx on public.team_members(team_id,user_id);
create unique index if not exists team_members_unique_lineup_position
  on public.team_members(team_id,lineup_position) where lineup_position is not null;
create unique index if not exists member_notes_team_user_uidx on public.member_notes(team_id,user_id);
create unique index if not exists invitations_code_uidx on public.invitations(code);
create unique index if not exists scrim_player_stats_event_user_uidx on public.scrim_player_stats(event_id,user_id);
create index if not exists team_events_team_starts_idx on public.team_events(team_id,starts_at);
create index if not exists team_tasks_team_created_idx on public.team_tasks(team_id,created_at desc);
create index if not exists team_announcements_team_created_idx on public.team_announcements(team_id,created_at desc);
create index if not exists weekly_availability_team_week_day_idx on public.weekly_availability_slots(team_id,week_start,day,start_time);
create index if not exists scrim_player_stats_team_event_idx on public.scrim_player_stats(team_id,event_id);

-- ---------------------------------------------------------------------------
-- Security helper functions. SECURITY DEFINER avoids recursive RLS evaluation.
-- ---------------------------------------------------------------------------

create or replace function public.is_team_member(target_team uuid)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.team_members tm
    where tm.team_id = target_team and tm.user_id = auth.uid()
  );
$$;

create or replace function public.is_team_manager(target_team uuid)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.team_members tm
    where tm.team_id = target_team and tm.user_id = auth.uid()
      and tm.role in ('captain','coach')
  );
$$;

revoke all on function public.is_team_member(uuid) from public;
revoke all on function public.is_team_manager(uuid) from public;
grant execute on function public.is_team_member(uuid) to authenticated;
grant execute on function public.is_team_manager(uuid) to authenticated;

-- Create a profile automatically for every new auth account.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public, auth, pg_temp
as $$
declare
  chosen_username text;
begin
  chosen_username := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'username'), ''),
    nullif(split_part(coalesce(new.email,''), '@', 1), ''),
    'Player'
  );
  insert into public.profiles (id, username)
  values (new.id, chosen_username)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
drop trigger if exists on_auth_user_created_team_hq on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Backfill profiles for accounts that existed before this setup was run.
insert into public.profiles (id, username)
select u.id, coalesce(nullif(btrim(u.raw_user_meta_data ->> 'username'),''), nullif(split_part(coalesce(u.email,''),'@',1),''), 'Player')
from auth.users u
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- App RPCs: create a workspace, join with invite, and issue invite codes.
-- ---------------------------------------------------------------------------

create or replace function public.create_team(team_name text)
returns uuid
language plpgsql security definer
set search_path = public, auth, pg_temp
as $$
declare
  new_team_id uuid;
  clean_name text := btrim(coalesce(team_name,''));
begin
  if auth.uid() is null then raise exception 'You must be signed in.'; end if;
  if length(clean_name) < 2 or length(clean_name) > 60 then
    raise exception 'Team name must be between 2 and 60 characters.';
  end if;
  insert into public.teams(name, created_by) values (clean_name, auth.uid())
  returning id into new_team_id;
  insert into public.team_members(team_id,user_id,role,is_starter)
  values (new_team_id,auth.uid(),'captain',false);
  return new_team_id;
end;
$$;

create or replace function public.join_team(invite_code text)
returns uuid
language plpgsql security definer
set search_path = public, auth, pg_temp
as $$
declare
  invite_row public.invitations%rowtype;
begin
  if auth.uid() is null then raise exception 'You must be signed in.'; end if;
  select * into invite_row
  from public.invitations
  where upper(code) = upper(btrim(invite_code))
  for update;
  if not found then raise exception 'Invite code not found.'; end if;
  if invite_row.revoked then raise exception 'This invite has been revoked.'; end if;
  if invite_row.expires_at <= now() then raise exception 'This invite has expired.'; end if;
  if invite_row.max_uses is not null and invite_row.uses >= invite_row.max_uses then
    raise exception 'This invite has reached its use limit.';
  end if;
  if exists (select 1 from public.team_members where team_id=invite_row.team_id and user_id=auth.uid()) then
    raise exception 'You are already a member of this team.';
  end if;
  insert into public.team_members(team_id,user_id,role)
  values (invite_row.team_id,auth.uid(),invite_row.role);
  update public.invitations set uses=uses+1 where id=invite_row.id;
  return invite_row.team_id;
end;
$$;

-- Drop the existing signature first because PostgreSQL will not allow CREATE OR REPLACE
-- to remove/change defaults already attached to its input parameters.
drop function if exists public.create_invite(uuid,text,integer,integer);

create function public.create_invite(t uuid, r text, days integer, max_uses integer default null)
returns text
language plpgsql security definer
set search_path = public, auth, pg_temp
as $$
declare
  new_code text;
begin
  if auth.uid() is null then raise exception 'You must be signed in.'; end if;
  if not public.is_team_manager(t) then raise exception 'Only captains and managers can create invites.'; end if;
  if r not in ('player','substitute','coach') then raise exception 'Invalid invite role.'; end if;
  if days is null or days < 1 or days > 90 then raise exception 'Invite duration must be between 1 and 90 days.'; end if;
  if max_uses is not null and max_uses < 1 then raise exception 'Max uses must be positive.'; end if;
  new_code := upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
  insert into public.invitations(team_id,code,role,expires_at,max_uses,created_by)
  values (t,new_code,r,now() + make_interval(days => days),max_uses,auth.uid());
  return new_code;
end;
$$;

revoke all on function public.create_team(text) from public;
revoke all on function public.join_team(text) from public;
revoke all on function public.create_invite(uuid,text,integer,integer) from public;
grant execute on function public.create_team(text) to authenticated;
grant execute on function public.join_team(text) to authenticated;
grant execute on function public.create_invite(uuid,text,integer,integer) to authenticated;

-- ---------------------------------------------------------------------------
-- Reset policies on app-owned tables, then apply the intended team boundaries.
-- Existing rows remain untouched. Re-running this script recreates these policies.
-- ---------------------------------------------------------------------------

do $$
declare p record;
begin
  for p in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname='public'
      and tablename in ('profiles','teams','team_members','invitations','team_events',
        'team_tasks','team_announcements','member_notes','weekly_availability_slots','scrim_player_stats','playtime_requests')
  loop
    execute format('drop policy if exists %I on %I.%I',p.policyname,p.schemaname,p.tablename);
  end loop;
end $$;

alter table public.profiles enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.invitations enable row level security;
alter table public.team_events enable row level security;
alter table public.team_tasks enable row level security;
alter table public.team_announcements enable row level security;
alter table public.member_notes enable row level security;
alter table public.weekly_availability_slots enable row level security;
alter table public.scrim_player_stats enable row level security;
alter table public.playtime_requests enable row level security;

-- Profiles: users manage their own profile; teammates can view profiles together.
create policy profiles_select_self_or_teammate on public.profiles
for select to authenticated using (
  id = auth.uid() or exists (
    select 1 from public.team_members mine
    join public.team_members theirs on theirs.team_id=mine.team_id
    where mine.user_id=auth.uid() and theirs.user_id=profiles.id
  )
);
create policy profiles_update_self on public.profiles
for update to authenticated using (id=auth.uid()) with check (id=auth.uid());
grant select, update on public.profiles to authenticated;

-- Teams and membership.
create policy teams_select_members on public.teams
for select to authenticated using (public.is_team_member(id));
create policy teams_update_managers on public.teams
for update to authenticated using (public.is_team_manager(id))
with check (public.is_team_manager(id));
grant select, update on public.teams to authenticated;

create policy team_members_select_team on public.team_members
for select to authenticated using (public.is_team_member(team_id));
create policy team_members_update_managers on public.team_members
for update to authenticated using (public.is_team_manager(team_id))
with check (public.is_team_manager(team_id));
create policy team_members_delete_managers on public.team_members
for delete to authenticated using (
  public.is_team_manager(team_id) and role <> 'captain'
);
grant select, update, delete on public.team_members to authenticated;

-- Invitations: only team managers can inspect, revoke, or create invite rows.
create policy invitations_select_managers on public.invitations
for select to authenticated using (public.is_team_manager(team_id));
create policy invitations_insert_managers on public.invitations
for insert to authenticated with check (
  created_by=auth.uid() and public.is_team_manager(team_id)
);
create policy invitations_update_managers on public.invitations
for update to authenticated using (public.is_team_manager(team_id))
with check (public.is_team_manager(team_id));
grant select, insert, update on public.invitations to authenticated;

-- Events: team-visible; managers control schedule and results.
create policy team_events_select_members on public.team_events
for select to authenticated using (public.is_team_member(team_id));
create policy team_events_insert_managers on public.team_events
for insert to authenticated with check (
  created_by=auth.uid() and public.is_team_manager(team_id)
);
create policy team_events_update_managers on public.team_events
for update to authenticated using (public.is_team_manager(team_id))
with check (public.is_team_manager(team_id));
create policy team_events_delete_managers on public.team_events
for delete to authenticated using (public.is_team_manager(team_id));
grant select, insert, update, delete on public.team_events to authenticated;

-- Tasks: everyone can view; managers create/delete; assignees can tick completion.
create policy team_tasks_select_members on public.team_tasks
for select to authenticated using (public.is_team_member(team_id));
create policy team_tasks_insert_managers on public.team_tasks
for insert to authenticated with check (
  created_by=auth.uid() and public.is_team_manager(team_id)
);
create policy team_tasks_update_managers_or_assignee on public.team_tasks
for update to authenticated using (
  public.is_team_manager(team_id) or assigned_to=auth.uid()
) with check (
  public.is_team_manager(team_id) or assigned_to=auth.uid()
);
create policy team_tasks_delete_managers on public.team_tasks
for delete to authenticated using (public.is_team_manager(team_id));
grant select, insert, update, delete on public.team_tasks to authenticated;

-- Announcements: all members read; managers publish, pin and delete.
create policy team_announcements_select_members on public.team_announcements
for select to authenticated using (public.is_team_member(team_id));
create policy team_announcements_insert_managers on public.team_announcements
for insert to authenticated with check (
  created_by=auth.uid() and public.is_team_manager(team_id)
);
create policy team_announcements_update_managers on public.team_announcements
for update to authenticated using (public.is_team_manager(team_id))
with check (public.is_team_manager(team_id));
create policy team_announcements_delete_managers on public.team_announcements
for delete to authenticated using (public.is_team_manager(team_id));
grant select, insert, update, delete on public.team_announcements to authenticated;

-- Private management notes: only captains/coaches can access.
create policy member_notes_manager_all on public.member_notes
for all to authenticated using (public.is_team_manager(team_id))
with check (public.is_team_manager(team_id));
grant select, insert, update, delete on public.member_notes to authenticated;

-- Availability: team can see it; each member manages their own windows.
create policy availability_select_members on public.weekly_availability_slots
for select to authenticated using (public.is_team_member(team_id));
create policy availability_insert_self on public.weekly_availability_slots
for insert to authenticated with check (
  user_id=auth.uid() and public.is_team_member(team_id)
);
create policy availability_update_self_or_manager on public.weekly_availability_slots
for update to authenticated using (
  user_id=auth.uid() or public.is_team_manager(team_id)
) with check (
  (user_id=auth.uid() or public.is_team_manager(team_id))
  and public.is_team_member(team_id)
);
create policy availability_delete_self_or_manager on public.weekly_availability_slots
for delete to authenticated using (
  user_id=auth.uid() or public.is_team_manager(team_id)
);
grant select, insert, update, delete on public.weekly_availability_slots to authenticated;

-- Playtime requests: only team leadership sees the queue; players can see their own requests.
drop policy if exists playtime_requests_select_members on public.playtime_requests;
drop policy if exists playtime_requests_select_leadership_or_self on public.playtime_requests;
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

-- Player stats: team-visible; managers record/edit them.
create policy scrim_stats_select_members on public.scrim_player_stats
for select to authenticated using (public.is_team_member(team_id));
create policy scrim_stats_insert_managers on public.scrim_player_stats
for insert to authenticated with check (
  created_by=auth.uid()
  and public.is_team_manager(team_id)
  and public.is_team_member(team_id)
  and exists(select 1 from public.team_events e where e.id=event_id and e.team_id=scrim_player_stats.team_id and e.event_type='scrim')
  and exists(select 1 from public.team_members m where m.team_id=scrim_player_stats.team_id and m.user_id=scrim_player_stats.user_id)
);
create policy scrim_stats_update_managers on public.scrim_player_stats
for update to authenticated using (public.is_team_manager(team_id))
with check (
  public.is_team_manager(team_id)
  and exists(select 1 from public.team_events e where e.id=event_id and e.team_id=scrim_player_stats.team_id and e.event_type='scrim')
  and exists(select 1 from public.team_members m where m.team_id=scrim_player_stats.team_id and m.user_id=scrim_player_stats.user_id)
);
create policy scrim_stats_delete_managers on public.scrim_player_stats
for delete to authenticated using (public.is_team_manager(team_id));
grant select, insert, update, delete on public.scrim_player_stats to authenticated;

-- ---------------------------------------------------------------------------
-- Public avatar bucket. Files are stored under a folder named by auth user id.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('avatars','avatars',true,2097152,array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set public=true, file_size_limit=2097152,
  allowed_mime_types=array['image/png','image/jpeg','image/webp'];

drop policy if exists avatars_public_read on storage.objects;
drop policy if exists avatars_insert_own_folder on storage.objects;
drop policy if exists avatars_update_own_folder on storage.objects;
drop policy if exists avatars_delete_own_folder on storage.objects;
create policy avatars_public_read on storage.objects
for select to public using (bucket_id='avatars');
create policy avatars_insert_own_folder on storage.objects
for insert to authenticated with check (
  bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text
);
create policy avatars_update_own_folder on storage.objects
for update to authenticated using (
  bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text
) with check (
  bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text
);
create policy avatars_delete_own_folder on storage.objects
for delete to authenticated using (
  bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text
);

-- Realtime publication is optional; add only app tables not already present.
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname='supabase_realtime') then
    foreach t in array array['team_members','profiles','team_events','team_tasks','team_announcements','weekly_availability_slots','scrim_player_stats','playtime_requests']
    loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname='supabase_realtime' and schemaname='public' and tablename=t
      ) then
        execute format('alter publication supabase_realtime add table public.%I',t);
      end if;
    end loop;
  end if;
end $$;

notify pgrst, 'reload schema';

commit;

-- Quick verification after successful execution:
-- select table_name from information_schema.tables
-- where table_schema='public' and table_name in
-- ('profiles','teams','team_members','invitations','team_events','team_tasks',
--  'team_announcements','member_notes','weekly_availability_slots','scrim_player_stats')
-- order by table_name;
