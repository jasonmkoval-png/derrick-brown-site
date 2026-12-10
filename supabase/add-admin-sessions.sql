-- Sessions Derrick adds himself from the admin Calendar ("Add session").
-- Run this once in Supabase → SQL Editor (safe to run again).
-- It's also in schema.sql, for new setups.

-- Sessions Derrick adds himself (e.g. an old client who texts him to book).
-- No payment or package: just who, where and when. They block that time for
-- online booking like any other session. Either a gym from the site
-- (location_id) or another place typed in (other_location).
create table if not exists public.admin_sessions (
  id             text primary key default gen_random_uuid()::text,
  athlete_name   text not null check (char_length(trim(athlete_name)) between 1 and 120),
  location_id    text references public.locations(id) on delete set null,
  other_location text check (char_length(other_location) <= 200),
  start_at       timestamptz not null,
  end_at         timestamptz not null,
  notes          text check (char_length(notes) <= 1000),
  created_at     timestamptz not null default now(),
  check (end_at > start_at),
  check (location_id is not null or coalesce(trim(other_location), '') <> '')
);

alter table public.admin_sessions enable row level security;
drop policy if exists "Admin only" on public.admin_sessions;
create policy "Admin only" on public.admin_sessions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.admin_sessions from anon;
grant select, insert, update, delete on public.admin_sessions to authenticated;

-- Online booking now treats these sessions as taken (same as before, plus admin_sessions).
create or replace function public.assert_slot_free(p_location_id text, p_start timestamptz, p_end timestamptz)
returns void language plpgsql stable security definer set search_path = ''
as $$
declare
  tz          constant text := 'America/Boise';
  s           public.booking_settings;
  local_start timestamp := p_start at time zone tz;
  local_end   timestamp := p_end at time zone tz;
  taken       constant text := 'Sorry, that time was just taken or is no longer available. Please pick another time.';
begin
  select * into s from public.booking_settings where id;

  if not exists (select 1 from public.locations l where l.id = p_location_id and l.active) then
    raise exception 'That location is not available.' using hint = 'VALIDATION';
  end if;

  if p_start < now() + make_interval(hours => s.min_notice_hours)
     or local_start::date > (now() at time zone tz)::date + s.max_advance_days
     or local_end::date <> local_start::date
  then
    raise exception '%', taken using hint = 'SLOT_TAKEN';
  end if;

  if not exists (
    select 1 from public.availability_rules r
    where r.location_id = p_location_id and r.active
      and ((r.kind = 'weekly' and r.weekday = extract(dow from local_start)::int)
        or (r.kind = 'date' and r.date = local_start::date))
      and r.start_time <= local_start::time
      and r.end_time   >= local_end::time
  ) then
    raise exception '%', taken using hint = 'SLOT_TAKEN';
  end if;

  if exists (
    select 1 from public.blocked_times b
    where (b.location_id is null or b.location_id = p_location_id)
      and b.start_at < p_end and b.end_at > p_start
  ) then
    raise exception '%', taken using hint = 'SLOT_TAKEN';
  end if;

  if exists (
    select 1 from public.bookings b
    where b.status <> 'cancelled'
      and not (b.status = 'pending' and b.hold_expires_at < now())
      and b.start_at < p_end   + make_interval(mins => s.buffer_minutes)
      and b.end_at   > p_start - make_interval(mins => s.buffer_minutes)
  ) then
    raise exception '%', taken using hint = 'SLOT_TAKEN';
  end if;

  -- Sessions Derrick added himself count as taken too.
  if exists (
    select 1 from public.admin_sessions m
    where m.start_at < p_end   + make_interval(mins => s.buffer_minutes)
      and m.end_at   > p_start - make_interval(mins => s.buffer_minutes)
  ) then
    raise exception '%', taken using hint = 'SLOT_TAKEN';
  end if;
end $$;

create or replace function public.get_busy_times(p_from timestamptz, p_to timestamptz)
returns table (kind text, location_id text, start_at timestamptz, end_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select 'booking', b.location_id, b.start_at, b.end_at from public.bookings b
    where b.status <> 'cancelled' and b.end_at > p_from and b.start_at < p_to
      and not (b.status = 'pending' and b.hold_expires_at < now())
  union all
  select 'booking', m.location_id, m.start_at, m.end_at from public.admin_sessions m
    where m.end_at > p_from and m.start_at < p_to
  union all
  select 'block', t.location_id, t.start_at, t.end_at from public.blocked_times t
    where t.end_at > p_from and t.start_at < p_to;
$$;

-- Tell Supabase's API about the change right away (otherwise it can say
-- "Could not find the table ... in the schema cache" for a while).
notify pgrst, 'reload schema';
