-- Team event attendance / RSVP.
begin;

create table if not exists public.team_event_attendance (
  team_id uuid not null references public.teams(id) on delete cascade,
  event_id uuid not null references public.team_events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('going','maybe','declined')),
  note text not null default '',
  updated_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create index if not exists team_event_attendance_team_event_idx
  on public.team_event_attendance(team_id, event_id);

alter table public.team_event_attendance enable row level security;
drop policy if exists event_attendance_select_members on public.team_event_attendance;
drop policy if exists event_attendance_insert_self on public.team_event_attendance;
drop policy if exists event_attendance_update_self on public.team_event_attendance;
drop policy if exists event_attendance_delete_self_or_managers on public.team_event_attendance;

create policy event_attendance_select_members on public.team_event_attendance
for select to authenticated using (public.is_team_member(team_id));

create policy event_attendance_insert_self on public.team_event_attendance
for insert to authenticated with check (
  user_id = auth.uid()
  and public.is_team_member(team_id)
  and exists (select 1 from public.team_events e where e.id=event_id and e.team_id=team_event_attendance.team_id)
);

create policy event_attendance_update_self on public.team_event_attendance
for update to authenticated using (user_id=auth.uid())
with check (user_id=auth.uid() and public.is_team_member(team_id));

create policy event_attendance_delete_self_or_managers on public.team_event_attendance
for delete to authenticated using (user_id=auth.uid() or public.is_team_manager(team_id));

grant select, insert, update, delete on public.team_event_attendance to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname='supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='team_event_attendance') then
    alter publication supabase_realtime add table public.team_event_attendance;
  end if;
end $$;

notify pgrst, 'reload schema';
commit;
