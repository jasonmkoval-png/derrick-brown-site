-- Gym requests: visitors asking to train at a gym that isn't on the site.
-- Run this once in Supabase → SQL Editor (safe to run again).
-- It's also at the end of schema.sql, for new setups.

create table if not exists public.gym_requests (
  id              text primary key default gen_random_uuid()::text,
  name            text not null check (char_length(name) between 1 and 120),
  email           text not null check (char_length(email) between 3 and 254),
  phone           text not null check (char_length(phone) between 7 and 40),
  gym_name        text not null check (char_length(gym_name) between 1 and 160),
  gym_address     text not null check (char_length(gym_address) between 1 and 300),
  preferred_times text check (char_length(preferred_times) <= 500),
  notes           text check (char_length(notes) <= 1000),
  -- new = not answered yet; handled = Derrick has dealt with it.
  status          text not null default 'new' check (status in ('new', 'handled')),
  created_at      timestamptz not null default now()
);

-- Only Derrick can see or change requests. Visitors send them through the
-- website's server (app/api/gym-request), which uses the secret key.
alter table public.gym_requests enable row level security;
drop policy if exists "Admin can do everything" on public.gym_requests;
create policy "Admin can do everything" on public.gym_requests
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.gym_requests from anon;
grant select, insert, update, delete on public.gym_requests to authenticated;

-- Tell Supabase's API about the change right away (otherwise it can say
-- "Could not find the table ... in the schema cache" for a while).
notify pgrst, 'reload schema';
