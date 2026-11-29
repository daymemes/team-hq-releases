-- Add an explicit practice event type to the shared team schedule.
begin;
alter table public.team_events drop constraint if exists team_events_event_type_check;
alter table public.team_events add constraint team_events_event_type_check
  check (event_type in ('scrim','practice','tournament','match','meeting','other','replay_review','tournament_day'));
notify pgrst, 'reload schema';
commit;
