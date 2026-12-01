-- Dev-only sample history for the demo user: the last 14 days of
-- days / slots / sessions, built from the user's own default templates.
-- Runs as postgres (RLS doesn't apply), so every row sets user_id explicitly.
-- Deterministic on purpose: same pattern every time, no random().

select set_config('seed.email', :'email', false) \g /dev/null

do $$
declare
  uid       uuid;
  b_social  uuid;
  d         date;
  i         int;
  tpl       record;
  s         jsonb;
  new_slot  uuid;
  st        text;
  mins      int;
  started   timestamptz;
begin
  select id into strict uid from auth.users where email = current_setting('seed.email');
  select id into strict b_social from public.blocks where user_id = uid and name = 'Social';

  for i in reverse 14..1 loop                    -- 14 days ago → yesterday
    d := current_date - i;

    -- rotate through the 3 default templates (Hard / Light / Rest)
    select * into strict tpl from public.day_templates
     where user_id = uid order by sort_order offset (i % 3) limit 1;

    insert into public.days (user_id, date, template_id, place_default, review_done, mood, is_freeze)
    values (uid, d, tpl.id, tpl.place_default, true, 2 + (i % 4), i = 9);

    continue when i = 9;                          -- one freeze day: nothing planned or logged

    for s in select value from jsonb_array_elements(tpl.slots) loop
      -- mostly honoured, some adjusted (60% of the time), a few skipped
      st := case
              when (i + (s->>'start')::int / 60) % 7 = 0 then 'skipped'
              when (i + (s->>'start')::int / 60) % 5 = 0 then 'adjusted'
              else 'honoured'
            end;

      insert into public.slots (user_id, date, start_min, end_min, block_id, energy, status)
      values (uid, d, (s->>'start')::int, (s->>'end')::int, (s->>'block_id')::uuid, s->>'energy', st)
      returning id into new_slot;

      continue when st = 'skipped';

      mins    := ((s->>'end')::int - (s->>'start')::int) * (case when st = 'adjusted' then 60 else 100 end) / 100;
      started := (d + make_interval(mins => (s->>'start')::int)) at time zone 'Europe/Paris';

      insert into public.sessions (user_id, slot_id, block_id, started_at, ended_at, place, source)
      values (uid, new_slot, (s->>'block_id')::uuid, started, started + make_interval(mins => mins),
              tpl.place_default, 'timer');
    end loop;

    -- Social isn't in any template: log it by hand on Fridays and Saturdays, 19:00–21:30
    if extract(isodow from d) in (5, 6) then
      started := (d + time '19:00') at time zone 'Europe/Paris';
      insert into public.sessions (user_id, block_id, started_at, ended_at, place, source)
      values (uid, b_social, started, started + interval '150 minutes', 'outside', 'manual');
    end if;
  end loop;
end $$;
