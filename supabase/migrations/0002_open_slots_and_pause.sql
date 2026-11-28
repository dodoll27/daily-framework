-- "Doing rn" open-ended slots + pausing timers.

-- An open slot has no real end yet: it grows with its running session and is
-- closed (end_min set, status honoured) when that session stops.
alter table public.slots add column is_open boolean not null default false;

-- A paused session keeps ended_at null (so it still holds the one-running-timer
-- index: one active or paused thing at a time). Logged time excludes pauses:
--   minutes = (coalesce(ended_at, paused_at, now()) - started_at) - paused_seconds
alter table public.sessions add column paused_at timestamptz;
alter table public.sessions add column paused_seconds int not null default 0 check (paused_seconds >= 0);
alter table public.sessions add constraint sessions_paused_only_when_running
  check (paused_at is null or ended_at is null);

-- Make the API pick up the new columns right away.
notify pgrst, 'reload schema';
