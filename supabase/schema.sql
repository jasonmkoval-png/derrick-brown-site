-- =====================================================================
-- Coach Derrick: Supabase database setup.
--
-- HOW TO RUN: Supabase dashboard → SQL Editor → New query → paste this
-- whole file → Run. It is safe to run again: existing tables and data are
-- kept, and functions and security rules are refreshed.
--
-- What it creates:
--   1. Tables (packages, gyms, availability, bookings, customers, ...).
--   2. Starting data: the 4 packages, 3 gyms, sample weekly hours.
--   3. Security rules (Row Level Security):
--        - Anyone can read packages, gyms, opening hours and settings.
--        - Only Derrick (apttmh.db@gmail.com, signed in) can change them,
--          see time off, and see every customer and booking.
--        - A signed-in customer can read only their own bookings.
--   4. Database functions the website calls to book and cancel sessions,
--      so every booking is checked and saved in one safe step.
--   5. Checkout functions that only the website's SERVER can call (with the
--      Supabase secret key): start a Stripe payment, confirm it, release it.
--
-- Times: "timestamptz" columns are exact moments (stored in UTC).
-- Opening-hour times ("time" / "date" columns) are America/Boise local time.
-- Money: whole cents (18000 = $180).
-- =====================================================================

-- ------------------------------------------------------------ catalog

create table if not exists public.packages (
  id              text primary key,                 -- slug, e.g. 'light'
  name            text not null,
  description     text not null,
  athletes_min    int  not null default 1 check (athletes_min >= 1),
  athletes_max    int  not null default 1 check (athletes_max >= athletes_min),
  sessions        int  not null check (sessions >= 1),
  session_minutes int  not null check (session_minutes between 15 and 240),
  price_cents     int  not null check (price_cents >= 0),
  badge           text,
  highlight       boolean not null default false,
  note            text,
  value_tag       text,
  active          boolean not null default true,
  sort_order      int not null default 0
);

create table if not exists public.locations (
  id         text primary key default gen_random_uuid()::text,
  name       text not null,
  street     text not null,
  city       text not null,
  state      char(2) not null,
  zip        text not null,
  active     boolean not null default true,
  sort_order int not null default 0
);

-- ------------------------------------------------------- availability

-- kind = 'weekly' uses weekday (0 = Sunday); kind = 'date' uses date.
create table if not exists public.availability_rules (
  id          text primary key default gen_random_uuid()::text,
  location_id text not null references public.locations(id) on delete cascade,
  kind        text not null check (kind in ('weekly', 'date')),
  weekday     smallint check (weekday between 0 and 6),
  date        date,
  start_time  time not null,
  end_time    time not null,
  active      boolean not null default true,
  check (end_time > start_time),
  check (
    (kind = 'weekly' and weekday is not null and date is null) or
    (kind = 'date'   and date is not null and weekday is null)
  )
);

create table if not exists public.blocked_times (
  id          text primary key default gen_random_uuid()::text,
  location_id text references public.locations(id) on delete cascade,  -- null = every location
  start_at    timestamptz not null,
  end_at      timestamptz not null,
  reason      text,
  check (end_at > start_at)
);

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

-- Single-row settings table.
create table if not exists public.booking_settings (
  id                    boolean primary key default true check (id),
  min_notice_hours      int not null default 24  check (min_notice_hours between 0 and 336),
  buffer_minutes        int not null default 15  check (buffer_minutes between 0 and 120),
  slot_interval_minutes int not null default 30  check (slot_interval_minutes between 5 and 120),
  max_advance_days      int not null default 60  check (max_advance_days between 1 and 365)
);

-- ------------------------------------------------- people & bookings

create table if not exists public.customers (
  id         text primary key default gen_random_uuid()::text,
  name       text not null,
  email      text not null unique check (email = lower(email)),  -- matched to the sign-in email
  phone      text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.athletes (
  id          text primary key default gen_random_uuid()::text,
  customer_id text not null references public.customers(id) on delete cascade,
  name        text not null,
  age         int  not null check (age between 3 and 99),
  skill_level text not null check (skill_level in ('beginner', 'intermediate', 'advanced')),
  created_at  timestamptz not null default now()
);

create table if not exists public.purchases (
  id                         text primary key default gen_random_uuid()::text,
  customer_id                text not null references public.customers(id),
  package_id                 text not null references public.packages(id),
  amount_cents               int  not null check (amount_cents >= 0),
  -- pending = waiting for Stripe; paid; expired = never paid (slot released).
  status                     text not null default 'pending' check (status in ('pending', 'paid', 'expired', 'refunded')),
  stripe_checkout_session_id text unique,   -- Stripe Checkout Session id (cs_...)
  -- What was bought, copied from the package at the time: changing a
  -- package later never changes what an existing customer gets.
  sessions                   int not null check (sessions >= 1),
  session_minutes            int not null check (session_minutes between 15 and 240),
  -- When the customer ticked "I agree to the policies" (free bookings; paid
  -- ones keep this on Stripe's record).
  policies_accepted_at       timestamptz,
  created_at                 timestamptz not null default now()
);

-- Purchase.athleteIds in TypeScript.
create table if not exists public.purchase_athletes (
  purchase_id text not null references public.purchases(id) on delete cascade,
  athlete_id  text not null references public.athletes(id) on delete cascade,
  primary key (purchase_id, athlete_id)
);

create table if not exists public.bookings (
  id          text primary key default gen_random_uuid()::text,
  customer_id text not null references public.customers(id),
  purchase_id text not null references public.purchases(id),
  credit_id   text,                         -- set once paid; foreign key added below (circular with session_credits)
  package_id  text not null references public.packages(id),
  location_id text not null references public.locations(id),
  start_at    timestamptz not null,
  end_at      timestamptz not null,
  -- pending = slot held while the customer pays on Stripe (until hold_expires_at).
  status      text not null default 'confirmed' check (status in ('pending', 'confirmed', 'cancelled', 'completed')),
  hold_expires_at timestamptz,
  notes       text,
  -- "Planning to bring anyone to train with you?" (optional): true = yes,
  -- false = no, null = not answered. bringing_note = how many and their names.
  bringing_others boolean,
  bringing_note   text check (char_length(bringing_note) <= 300),
  created_at  timestamptz not null default now(),
  check (end_at > start_at),
  -- Last line of defence: no two active sessions overlap, at any gym.
  -- (The booking functions below also enforce the buffer between sessions.)
  constraint bookings_no_overlap
    exclude using gist (tstzrange(start_at, end_at) with &&) where (status <> 'cancelled')
);

-- Booking.athleteIds in TypeScript.
create table if not exists public.booking_athletes (
  booking_id text not null references public.bookings(id) on delete cascade,
  athlete_id text not null references public.athletes(id) on delete cascade,
  primary key (booking_id, athlete_id)
);

create table if not exists public.session_credits (
  id          text primary key default gen_random_uuid()::text,
  purchase_id text not null references public.purchases(id) on delete cascade,
  customer_id text not null references public.customers(id),
  package_id  text not null references public.packages(id),
  status      text not null default 'available' check (status in ('available', 'booked', 'used')),
  booking_id  text unique references public.bookings(id) on delete set null
);

-- One free Assessment & Evaluation per client. A row per email that has
-- had one (the email typed at booking, and the signed-in account's email).
-- The primary key makes a second free booking for the same email impossible.
create table if not exists public.free_assessment_claims (
  email       text primary key check (email = lower(trim(email)) and email <> ''),
  purchase_id text not null references public.purchases(id) on delete cascade,
  created_at  timestamptz not null default now()
);

-- How many athletes actually came to a session: Derrick's own records,
-- entered in the admin calendar. Only Derrick can see or change these (not
-- on the bookings table, which customers can read). Changes nothing else.
-- One row per online booking OR per session Derrick added himself.
create table if not exists public.session_attendance (
  id               text primary key default gen_random_uuid()::text,
  booking_id       text unique references public.bookings(id) on delete cascade,
  admin_session_id text unique references public.admin_sessions(id) on delete cascade,
  attended         int not null check (attended between 0 and 50),
  updated_at       timestamptz not null default now(),
  check ((booking_id is null) <> (admin_session_id is null))
);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'bookings_credit_fk') then
    alter table public.bookings
      add constraint bookings_credit_fk foreign key (credit_id) references public.session_credits(id);
  end if;
end $$;

-- Upgrades for databases created before Stripe was connected (safe to re-run).
alter table public.bookings  add column if not exists hold_expires_at timestamptz;
alter table public.bookings  alter column credit_id drop not null;
alter table public.bookings  drop constraint if exists bookings_status_check;
alter table public.bookings  add constraint bookings_status_check
  check (status in ('pending', 'confirmed', 'cancelled', 'completed'));
-- Only a pending (unpaid) or cancelled booking may be without a session credit.
alter table public.bookings  drop constraint if exists bookings_credit_required;
alter table public.bookings  add constraint bookings_credit_required
  check (credit_id is not null or status in ('pending', 'cancelled'));
alter table public.purchases drop constraint if exists purchases_status_check;
alter table public.purchases add constraint purchases_status_check
  check (status in ('pending', 'paid', 'expired', 'refunded'));

-- Upgrades for databases created before purchases kept their own session
-- count and length (same as update-packages.sql). Existing purchases get
-- the package's values as they are now, before any package changes.
alter table public.purchases add column if not exists sessions int check (sessions >= 1);
alter table public.purchases add column if not exists session_minutes int check (session_minutes between 15 and 240);
alter table public.purchases add column if not exists policies_accepted_at timestamptz;
update public.purchases p
  set sessions = coalesce(p.sessions, pk.sessions), session_minutes = coalesce(p.session_minutes, pk.session_minutes)
  from public.packages pk
  where pk.id = p.package_id and (p.sessions is null or p.session_minutes is null);
alter table public.purchases alter column sessions set not null;
alter table public.purchases alter column session_minutes set not null;

-- Upgrades for the "bringing anyone?" question (same as update-packages.sql).
alter table public.bookings add column if not exists bringing_others boolean;
alter table public.bookings add column if not exists bringing_note text check (char_length(bringing_note) <= 300);

-- The rule that a package's most athletes can't be below its fewest (put
-- back if the column was ever deleted and added again).
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.packages'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) like '%athletes_max%'
  ) then
    alter table public.packages add constraint packages_athletes_max_check check (athletes_max >= athletes_min);
  end if;
end $$;

-- Anyone who already had a paid assessment has had their one assessment.
insert into public.free_assessment_claims (email, purchase_id, created_at)
  select distinct on (c.email) c.email, p.id, p.created_at
  from public.purchases p join public.customers c on c.id = p.customer_id
  where p.package_id = 'assessment' and p.status = 'paid'
  order by c.email, p.created_at
  on conflict (email) do nothing;

create index if not exists bookings_start_at_idx       on public.bookings (start_at);
create index if not exists bookings_customer_id_idx    on public.bookings (customer_id);
create index if not exists credits_purchase_status_idx on public.session_credits (purchase_id, status);
create index if not exists rules_location_id_idx       on public.availability_rules (location_id);
create index if not exists athletes_customer_id_idx    on public.athletes (customer_id);
create index if not exists purchases_customer_id_idx   on public.purchases (customer_id);

-- ------------------------------------------------------ starting data
-- "on conflict do nothing": running this file again never overwrites
-- changes Derrick has made in /admin.

insert into public.packages
  (id, name, description, note, athletes_min, athletes_max, sessions, session_minutes, price_cents, badge, highlight, value_tag, sort_order)
values
  ('assessment', 'Assessment & Evaluation',
   'A free 60-minute session where Derrick sees where the athlete''s game is today, then gives specific feedback and a plan for what to work on next. One per client.',
   'Best starting point for new and younger athletes', 1, 1, 1, 60, 0, null, false, null, 1),
  ('light', 'Light Package',
   'Four sessions to develop foundational skills and build a strong base for the future. Players get better training together, so bring teammates at no extra cost.',
   null, 1, 1, 4, 60, 20000, 'Recommended', true, null, 2),
  ('standard', 'Standard Package',
   'Eight sessions to build on a strong foundation and develop the skills that will take you to the next level. Come on your own or bring teammates at no extra cost.',
   null, 1, 1, 8, 60, 36000, null, false, null, 3),
  ('elite', 'Elite Package',
   'Twelve sessions for athletes committed to long-term development. Players push each other and get better together, so bring teammates at no extra cost.',
   null, 1, 1, 12, 60, 48000, null, false, 'Best value', 4)
on conflict (id) do nothing;

insert into public.locations (id, name, street, city, state, zip, sort_order) values
  ('prolab',              'Prolab Basketball Facility',    '2007 S Saturn Way #1102', 'Boise',    'ID', '83709', 1),
  ('south-meridian-ymca', 'Tomlinson South Meridian YMCA', '5155 S Hillsdale Ave',    'Meridian', 'ID', '83642', 2),
  ('west-boise-ymca',     'West Boise YMCA',               '5959 N Discovery Wy',     'Boise',    'ID', '83713', 3)
on conflict (id) do nothing;

-- SAMPLE weekly hours so the booking calendar has something to show.
-- Derrick replaces these with his real schedule in /admin → Availability.
insert into public.availability_rules (id, location_id, kind, weekday, start_time, end_time) values
  ('rule_prolab_mon', 'prolab',              'weekly', 1, '16:00', '20:00'),
  ('rule_prolab_wed', 'prolab',              'weekly', 3, '16:00', '20:00'),
  ('rule_smymca_tue', 'south-meridian-ymca', 'weekly', 2, '16:00', '19:00'),
  ('rule_smymca_thu', 'south-meridian-ymca', 'weekly', 4, '16:00', '19:00'),
  ('rule_wbymca_sat', 'west-boise-ymca',     'weekly', 6, '09:00', '13:00')
on conflict (id) do nothing;

insert into public.booking_settings default values on conflict (id) do nothing;

-- ---------------------------------------------------- who is signed in

-- Derrick's email. This is the single place that decides who the admin is.
create or replace function public.is_admin_email(p_email text) returns boolean
language sql immutable set search_path = ''
as $$
  select coalesce(lower(trim(p_email)) = 'apttmh.db@gmail.com', false);
$$;

-- True only for Derrick's account, and only once its email is confirmed.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where u.id = auth.uid()
      and public.is_admin_email(u.email)
      and u.email_confirmed_at is not null
  );
$$;

-- The signed-in person's confirmed email (lowercase), or null.
create or replace function public.my_email() returns text
language sql stable security definer set search_path = ''
as $$
  select lower(u.email) from auth.users u
  where u.id = auth.uid() and u.email_confirmed_at is not null;
$$;

-- The customer record that belongs to the signed-in person, or null.
create or replace function public.my_customer_id() returns text
language sql stable security definer set search_path = ''
as $$
  select c.id from public.customers c where c.email = public.my_email();
$$;

-- ------------------------------------------------------------ security
-- Row Level Security: with it on, a table returns nothing and accepts no
-- changes unless a policy below allows it.

alter table public.packages           enable row level security;
alter table public.locations          enable row level security;
alter table public.availability_rules enable row level security;
alter table public.blocked_times      enable row level security;
alter table public.admin_sessions     enable row level security;
alter table public.booking_settings   enable row level security;
alter table public.customers          enable row level security;
alter table public.athletes           enable row level security;
alter table public.purchases          enable row level security;
alter table public.purchase_athletes  enable row level security;
alter table public.bookings           enable row level security;
alter table public.booking_athletes   enable row level security;
alter table public.session_credits    enable row level security;
alter table public.free_assessment_claims enable row level security;
alter table public.session_attendance enable row level security;

-- Public catalog: anyone reads, only Derrick changes.
do $$
declare t text;
begin
  foreach t in array array['packages', 'locations', 'availability_rules', 'booking_settings'] loop
    execute format('drop policy if exists "Anyone can read" on public.%I', t);
    execute format('create policy "Anyone can read" on public.%I for select to anon, authenticated using (true)', t);
    execute format('drop policy if exists "Admin can change" on public.%I', t);
    execute format(
      'create policy "Admin can change" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- Time off (may include a private reason): only Derrick. The booking page
-- gets just the busy start/end times through get_busy_times() below.
drop policy if exists "Admin only" on public.blocked_times;
create policy "Admin only" on public.blocked_times
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Sessions Derrick adds himself: only Derrick. The booking page gets just
-- the busy start/end times through get_busy_times() below.
drop policy if exists "Admin only" on public.admin_sessions;
create policy "Admin only" on public.admin_sessions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Customer data: Derrick sees and changes everything; a signed-in customer
-- can only READ their own rows. Customers make changes only through the
-- booking functions below, which check permissions themselves.
do $$
declare t text;
begin
  foreach t in array array[
    'customers', 'athletes', 'purchases', 'purchase_athletes', 'bookings', 'booking_athletes', 'session_credits',
    'free_assessment_claims', 'session_attendance'
  ] loop
    execute format('drop policy if exists "Admin can do everything" on public.%I', t);
    execute format(
      'create policy "Admin can do everything" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    execute format('drop policy if exists "Customer reads own" on public.%I', t);
  end loop;
end $$;

create policy "Customer reads own" on public.customers
  for select to authenticated using (email = public.my_email());
create policy "Customer reads own" on public.athletes
  for select to authenticated using (customer_id = public.my_customer_id());
create policy "Customer reads own" on public.purchases
  for select to authenticated using (customer_id = public.my_customer_id());
create policy "Customer reads own" on public.session_credits
  for select to authenticated using (customer_id = public.my_customer_id());
create policy "Customer reads own" on public.bookings
  for select to authenticated using (customer_id = public.my_customer_id());
create policy "Customer reads own" on public.purchase_athletes
  for select to authenticated using (
    exists (select 1 from public.purchases p where p.id = purchase_id and p.customer_id = public.my_customer_id()));
create policy "Customer reads own" on public.booking_athletes
  for select to authenticated using (
    exists (select 1 from public.bookings b where b.id = booking_id and b.customer_id = public.my_customer_id()));

-- Table permissions (Row Level Security above still applies on top).
-- Visitors who are not signed in can only read the public catalog.
grant usage on schema public to anon, authenticated;
revoke all on all tables in schema public from anon;
grant select on public.packages, public.locations, public.availability_rules, public.booking_settings to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- ---------------------------------------------------- booking functions
-- These run with the database owner's rights ("security definer") so a
-- visitor can book without being able to read other people's data. Each
-- one checks its own inputs and permissions. Errors carry a code in
-- "hint" (NOT_FOUND, VALIDATION, SLOT_TAKEN, NO_CREDITS, TOO_LATE,
-- ALREADY_USED) that the
-- website turns into a friendly message.

-- Raises SLOT_TAKEN unless [p_start, p_end) is a bookable time: inside
-- Derrick's opening hours at that gym, not in time off, clear of other
-- sessions (plus the buffer), and within the notice / advance window.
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

-- A booking as JSON, with its athlete ids.
create or replace function public.booking_json(p_booking_id text)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select to_jsonb(b) || jsonb_build_object(
    'athlete_ids',
    coalesce((select jsonb_agg(ba.athlete_id) from public.booking_athletes ba where ba.booking_id = b.id), '[]'::jsonb))
  from public.bookings b where b.id = p_booking_id;
$$;

-- Books one credit into a time. Callers check the slot and permissions first.
create or replace function public.create_booking(
  p_credit_id text, p_location_id text, p_start timestamptz, p_end timestamptz, p_notes text)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  c    public.session_credits;
  v_id text;
begin
  select * into c from public.session_credits where id = p_credit_id for update;
  insert into public.bookings (customer_id, purchase_id, credit_id, package_id, location_id, start_at, end_at, notes)
    values (c.customer_id, c.purchase_id, c.id, c.package_id, p_location_id, p_start, p_end, nullif(trim(p_notes), ''))
    returning id into v_id;
  insert into public.booking_athletes (booking_id, athlete_id)
    select v_id, pa.athlete_id from public.purchase_athletes pa where pa.purchase_id = c.purchase_id;
  update public.session_credits set status = 'booked', booking_id = v_id where id = c.id;
  return v_id;
end $$;

-- ------------------------------------------------- checkout (Stripe)
-- The flow: the website's server calls start_checkout() when the customer
-- clicks Pay. That saves the purchase and first booking as "pending" and
-- holds the slot. Then the customer pays on Stripe's page, and Stripe tells
-- the server (webhook):
--   paid    -> confirm_checkout(): purchase paid, credits made, booking confirmed;
--   expired -> release_checkout(): booking cancelled, slot free again.
-- If a Stripe message is ever lost, a hold past hold_expires_at no longer
-- blocks the slot and is cleaned up by release_expired_holds().
-- Only the server (Supabase secret key, role service_role) can call these.

-- How long a slot is held while the customer is on Stripe's page. Stripe's
-- page itself closes after 30 minutes; the few extra minutes make sure a
-- payment made in the last second still finds its slot waiting.
create or replace function public.checkout_hold() returns interval
language sql immutable set search_path = ''
as $$ select interval '35 minutes' $$;

-- Cancels unpaid holds whose time ran out. Called inside the booking lock.
create or replace function public.release_expired_holds()
returns void language plpgsql security definer set search_path = ''
as $$
begin
  with gone as (
    update public.bookings set status = 'cancelled'
    where status = 'pending' and hold_expires_at < now()
    returning purchase_id
  )
  update public.purchases set status = 'expired'
  where status = 'pending' and id in (select purchase_id from gone);
end $$;

-- Finds the customer by email (or adds them) and their athletes, for a new
-- purchase. Returns { customer_id, athlete_ids }. Callers check the contact
-- details first. Existing customers' saved name, phone and athlete details
-- are only updated when they (or Derrick) are signed in, so a visitor can't
-- change someone else's details by typing their email.
create or replace function public.save_customer_and_athletes(
  p_name text, p_email text, p_phone text, p_athletes jsonb, p_signed_in_email text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_email       text := lower(trim(p_email));
  v_customer_id text;
  v_can_edit    boolean;
  v_athlete_ids text[] := '{}';
  v_ath_id      text;
  v_ath_name    text;
  v_age         int;
  a             jsonb;
begin
  select id into v_customer_id from public.customers where email = v_email;
  v_can_edit := v_customer_id is null
    or public.is_admin_email(p_signed_in_email)
    or lower(trim(p_signed_in_email)) = v_email;
  if v_customer_id is null then
    insert into public.customers (name, email, phone) values (trim(p_name), v_email, trim(p_phone))
      returning id into v_customer_id;
  elsif v_can_edit then
    update public.customers set name = trim(p_name), phone = trim(p_phone) where id = v_customer_id;
  end if;

  for a in select * from jsonb_array_elements(p_athletes) loop
    v_ath_name := trim(a->>'name');
    v_age := (a->>'age')::int;
    if coalesce(v_ath_name, '') = '' or v_age is null or v_age not between 3 and 99
       or coalesce(a->>'skillLevel', '') not in ('beginner', 'intermediate', 'advanced') then
      raise exception 'Please check each athlete''s name, age and skill level.' using hint = 'VALIDATION';
    end if;
    v_ath_id := null;
    select id into v_ath_id from public.athletes
      where customer_id = v_customer_id and lower(name) = lower(v_ath_name) limit 1;
    if v_ath_id is null then
      insert into public.athletes (customer_id, name, age, skill_level)
        values (v_customer_id, v_ath_name, v_age, a->>'skillLevel') returning id into v_ath_id;
    elsif v_can_edit then
      update public.athletes set age = v_age, skill_level = a->>'skillLevel' where id = v_ath_id;
    end if;
    if not v_ath_id = any (v_athlete_ids) then
      v_athlete_ids := v_athlete_ids || v_ath_id;
    end if;
  end loop;

  return jsonb_build_object('customer_id', v_customer_id, 'athlete_ids', to_jsonb(v_athlete_ids));
end $$;

-- Saves a PENDING purchase and first booking, holding the slot. The price
-- comes from the packages table, never from the browser. p_signed_in_email
-- is the email the server verified from the visitor's sign-in (or null).
-- Free packages never come here: they are booked by book_free_assessment().
-- p_bringing_others / p_bringing_note: the optional "Planning to bring
-- anyone to train with you?" answer, saved on the first booking.
drop function if exists public.start_checkout(text, text, timestamptz, text, text, text, jsonb, text, text);
create or replace function public.start_checkout(
  p_package_id text,
  p_location_id text,
  p_start timestamptz,
  p_name text,
  p_email text,
  p_phone text,
  p_athletes jsonb,          -- [{ "name": "Sam", "age": 12, "skillLevel": "beginner" }, ...]
  p_notes text default null,
  p_signed_in_email text default null,
  p_bringing_others boolean default null,
  p_bringing_note text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  pkg           public.packages;
  v_email       text := lower(trim(p_email));
  v_end         timestamptz;
  v_saved       jsonb;
  v_customer_id text;
  v_purchase_id text;
  v_booking_id  text;
  v_hold_until  timestamptz := now() + public.checkout_hold();
  n             int;
begin
  -- One booking at a time, so two people can't take the same slot.
  perform pg_advisory_xact_lock(hashtext('coach-derrick-bookings'));
  perform public.release_expired_holds();

  select * into pkg from public.packages where id = p_package_id and active;
  if not found then
    raise exception 'That package is no longer available.' using hint = 'NOT_FOUND';
  end if;
  if pkg.price_cents <= 0 then
    raise exception 'The % is free: no payment is needed.', pkg.name using hint = 'VALIDATION';
  end if;

  n := coalesce(jsonb_array_length(p_athletes), 0);
  if n < pkg.athletes_min or n > pkg.athletes_max then
    raise exception 'The % is for %–% athletes.', pkg.name, pkg.athletes_min, pkg.athletes_max using hint = 'VALIDATION';
  end if;
  if coalesce(trim(p_name), '') = '' or coalesce(trim(p_phone), '') = ''
     or coalesce(v_email, '') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$' then
    raise exception 'Please enter your name, a valid email and your phone number.' using hint = 'VALIDATION';
  end if;

  v_end := p_start + make_interval(mins => pkg.session_minutes);
  perform public.assert_slot_free(p_location_id, p_start, v_end);

  v_saved := public.save_customer_and_athletes(p_name, p_email, p_phone, p_athletes, p_signed_in_email);
  v_customer_id := v_saved->>'customer_id';

  -- The purchase keeps its own copy of the session count and length.
  insert into public.purchases (customer_id, package_id, amount_cents, status, sessions, session_minutes)
    values (v_customer_id, pkg.id, pkg.price_cents, 'pending', pkg.sessions, pkg.session_minutes)
    returning id into v_purchase_id;
  insert into public.purchase_athletes (purchase_id, athlete_id)
    select v_purchase_id, jsonb_array_elements_text(v_saved->'athlete_ids');

  -- The held slot. No session credit yet: those are made once paid.
  insert into public.bookings
      (customer_id, purchase_id, credit_id, package_id, location_id, start_at, end_at, status, hold_expires_at, notes,
       bringing_others, bringing_note)
    values (v_customer_id, v_purchase_id, null, pkg.id, p_location_id, p_start, v_end, 'pending', v_hold_until,
            nullif(trim(p_notes), ''), p_bringing_others,
            case when p_bringing_others then nullif(left(trim(p_bringing_note), 300), '') end)
    returning id into v_booking_id;
  insert into public.booking_athletes (booking_id, athlete_id)
    select v_booking_id, jsonb_array_elements_text(v_saved->'athlete_ids');

  return jsonb_build_object(
    'purchase_id',     v_purchase_id,
    'booking_id',      v_booking_id,
    'amount_cents',    pkg.price_cents,
    'package_name',    pkg.name,
    'sessions',        pkg.sessions,
    'email',           v_email,
    'hold_expires_at', v_hold_until
  );
end $$;

-- Books a FREE package (the Assessment & Evaluation) with no payment step:
-- checks the slot, saves the purchase as paid at $0, makes its session
-- credit and confirms the booking, all in one step.
-- One per client: refused (hint ALREADY_USED) if the email typed in, or the
-- signed-in account's email, has had one before. Cancelling it in time puts
-- the session back in their account to rebook; it never frees up a second
-- free assessment.
create or replace function public.book_free_assessment(
  p_package_id text,
  p_location_id text,
  p_start timestamptz,
  p_name text,
  p_email text,
  p_phone text,
  p_athletes jsonb,
  p_notes text default null,
  p_signed_in_email text default null,
  p_agreed_to_policies boolean default false)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  pkg           public.packages;
  v_email       text := lower(trim(p_email));
  v_signed_in   text := nullif(lower(trim(p_signed_in_email)), '');
  v_end         timestamptz;
  v_saved       jsonb;
  v_customer_id text;
  v_purchase_id text;
  v_credit_id   text;
  v_booking_id  text;
  n             int;
begin
  perform pg_advisory_xact_lock(hashtext('coach-derrick-bookings'));
  perform public.release_expired_holds();

  if p_agreed_to_policies is not true then
    raise exception 'Please agree to the booking policies before booking.' using hint = 'VALIDATION';
  end if;

  select * into pkg from public.packages where id = p_package_id and active;
  if not found then
    raise exception 'That package is no longer available.' using hint = 'NOT_FOUND';
  end if;
  if pkg.price_cents <> 0 then
    raise exception 'The % needs payment. Please book it through checkout.', pkg.name using hint = 'VALIDATION';
  end if;

  n := coalesce(jsonb_array_length(p_athletes), 0);
  if n < pkg.athletes_min or n > pkg.athletes_max then
    raise exception 'The % is for %–% athletes.', pkg.name, pkg.athletes_min, pkg.athletes_max using hint = 'VALIDATION';
  end if;
  if coalesce(trim(p_name), '') = '' or coalesce(trim(p_phone), '') = ''
     or coalesce(v_email, '') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$' then
    raise exception 'Please enter your name, a valid email and your phone number.' using hint = 'VALIDATION';
  end if;

  -- Derrick booking on someone's behalf doesn't use up his own email.
  if public.is_admin_email(v_signed_in) then
    v_signed_in := null;
  end if;
  if exists (select 1 from public.free_assessment_claims c where c.email = v_email or c.email = v_signed_in) then
    raise exception 'You''ve already had your free Assessment & Evaluation (one per client). Choose a package to keep training with Derrick.'
      using hint = 'ALREADY_USED';
  end if;

  v_end := p_start + make_interval(mins => pkg.session_minutes);
  perform public.assert_slot_free(p_location_id, p_start, v_end);

  v_saved := public.save_customer_and_athletes(p_name, p_email, p_phone, p_athletes, p_signed_in_email);
  v_customer_id := v_saved->>'customer_id';

  insert into public.purchases
      (customer_id, package_id, amount_cents, status, sessions, session_minutes, policies_accepted_at)
    values (v_customer_id, pkg.id, 0, 'paid', pkg.sessions, pkg.session_minutes, now())
    returning id into v_purchase_id;
  insert into public.purchase_athletes (purchase_id, athlete_id)
    select v_purchase_id, jsonb_array_elements_text(v_saved->'athlete_ids');

  insert into public.free_assessment_claims (email, purchase_id) values (v_email, v_purchase_id);
  if v_signed_in is not null and v_signed_in <> v_email then
    insert into public.free_assessment_claims (email, purchase_id) values (v_signed_in, v_purchase_id)
      on conflict (email) do nothing;
  end if;

  insert into public.session_credits (purchase_id, customer_id, package_id)
    select v_purchase_id, v_customer_id, pkg.id from generate_series(1, pkg.sessions);
  select id into v_credit_id from public.session_credits where purchase_id = v_purchase_id order by id limit 1;
  v_booking_id := public.create_booking(v_credit_id, p_location_id, p_start, v_end, p_notes);

  return jsonb_build_object('purchase_id', v_purchase_id, 'booking_id', v_booking_id, 'email', v_email);
end $$;

-- Payment succeeded (Stripe webhook): mark paid, create the session
-- credits and confirm the first booking. Safe to call twice: Stripe can
-- send the same message more than once.
-- Returns result = 'confirmed', 'already_paid', or 'slot_lost' (the hold ran
-- out and someone else took the time: the customer keeps all their credits
-- and can book from their account; Derrick should contact them).
create or replace function public.confirm_checkout(p_purchase_id text, p_stripe_checkout_session_id text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  p            public.purchases;
  pkg          public.packages;
  b            public.bookings;
  v_credit_ids text[];
  v_result     text := 'confirmed';
begin
  perform pg_advisory_xact_lock(hashtext('coach-derrick-bookings'));

  select * into p from public.purchases where id = p_purchase_id for update;
  if not found then
    raise exception 'Purchase not found.' using hint = 'NOT_FOUND';
  end if;
  select * into b from public.bookings where purchase_id = p.id order by created_at limit 1 for update;

  if p.status = 'paid' then
    return jsonb_build_object('result', 'already_paid', 'purchase_id', p.id, 'booking_id', b.id, 'booking_status', b.status);
  end if;
  if p.status not in ('pending', 'expired') then
    raise exception 'Purchase is %, not pending.', p.status using hint = 'VALIDATION';
  end if;

  select * into pkg from public.packages where id = p.package_id;
  update public.purchases
    set status = 'paid', stripe_checkout_session_id = coalesce(p_stripe_checkout_session_id, stripe_checkout_session_id)
    where id = p.id;

  -- The session count saved when they started checkout, even if the package changed since.
  with ins as (
    insert into public.session_credits (purchase_id, customer_id, package_id)
      select p.id, p.customer_id, p.package_id from generate_series(1, coalesce(p.sessions, pkg.sessions))
      returning id
  )
  select array_agg(id) into v_credit_ids from ins;

  if b.id is not null and b.status = 'cancelled' then
    -- The hold ran out before the payment arrived: take the slot back if it is still free.
    begin
      perform public.assert_slot_free(b.location_id, b.start_at, b.end_at);
      update public.bookings set status = 'pending' where id = b.id;
      b.status := 'pending';
    exception when others then
      v_result := 'slot_lost';
    end;
  end if;

  if b.id is not null and b.status = 'pending' then
    update public.bookings set status = 'confirmed', credit_id = v_credit_ids[1], hold_expires_at = null where id = b.id;
    update public.session_credits set status = 'booked', booking_id = b.id where id = v_credit_ids[1];
  elsif b.id is null then
    v_result := 'slot_lost';
  end if;

  return jsonb_build_object('result', v_result, 'purchase_id', p.id, 'booking_id', b.id,
                            'booking_status', case when v_result = 'slot_lost' then 'cancelled' else 'confirmed' end);
end $$;

-- Not paid (Stripe session expired, or the customer cancelled): free the
-- slot. Does nothing if the purchase was already paid or released.
-- Returns true if a hold was released.
create or replace function public.release_checkout(p_purchase_id text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('coach-derrick-bookings'));
  update public.purchases set status = 'expired' where id = p_purchase_id and status = 'pending';
  if not found then
    return false;
  end if;
  update public.bookings set status = 'cancelled', hold_expires_at = null
    where purchase_id = p_purchase_id and status = 'pending';
  return true;
end $$;

-- Books one remaining session of a package (from /account). Only the
-- customer who owns the package, or Derrick, can do this. The optional
-- "bringing anyone?" answer is saved on the booking.
drop function if exists public.book_with_credit(text, text, timestamptz, text);
create or replace function public.book_with_credit(
  p_purchase_id text, p_location_id text, p_start timestamptz, p_notes text default null,
  p_bringing_others boolean default null, p_bringing_note text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  p           public.purchases;
  pkg         public.packages;
  v_credit_id text;
  v_end       timestamptz;
  v_booking_id text;
begin
  perform pg_advisory_xact_lock(hashtext('coach-derrick-bookings'));
  perform public.release_expired_holds();

  select * into p from public.purchases where id = p_purchase_id and status = 'paid';
  -- coalesce: a visitor with no customer record must count as "not the owner".
  if not found or not coalesce(public.is_admin() or p.customer_id = public.my_customer_id(), false) then
    raise exception 'Purchase not found.' using hint = 'NOT_FOUND';
  end if;
  select * into pkg from public.packages where id = p.package_id;

  select id into v_credit_id from public.session_credits
    where purchase_id = p.id and status = 'available' order by id limit 1 for update;
  if v_credit_id is null then
    raise exception 'There are no sessions left on this package.' using hint = 'NO_CREDITS';
  end if;

  -- The session length they bought, even if the package changed since.
  v_end := p_start + make_interval(mins => coalesce(p.session_minutes, pkg.session_minutes));
  perform public.assert_slot_free(p_location_id, p_start, v_end);
  -- Two separate steps: read back in the same step that saves it, the new
  -- booking isn't visible yet and the website got nothing back.
  v_booking_id := public.create_booking(v_credit_id, p_location_id, p_start, v_end, p_notes);
  update public.bookings
    set bringing_others = p_bringing_others,
        bringing_note = case when p_bringing_others then nullif(left(trim(p_bringing_note), 300), '') end
    where id = v_booking_id;
  return public.booking_json(v_booking_id);
end $$;

-- Cancels a session and gives its credit back. Customers can cancel their
-- own sessions up to the minimum notice; Derrick can cancel any, anytime.
create or replace function public.cancel_booking(p_booking_id text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  b public.bookings;
  s public.booking_settings;
begin
  select * into s from public.booking_settings where id;
  select * into b from public.bookings where id = p_booking_id and status = 'confirmed' for update;
  if not found or not coalesce(public.is_admin() or b.customer_id = public.my_customer_id(), false) then
    raise exception 'Booking not found.' using hint = 'NOT_FOUND';
  end if;
  if not public.is_admin() and now() > b.start_at - make_interval(hours => s.min_notice_hours) then
    raise exception 'Sessions can be cancelled up to % hours before they start. Please contact Derrick.',
      s.min_notice_hours using hint = 'TOO_LATE';
  end if;
  update public.bookings set status = 'cancelled' where id = b.id;
  update public.session_credits set status = 'available', booking_id = null where id = b.credit_id;
end $$;

-- Busy times for the booking calendar: start/end only, no names or reasons.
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

-- What the confirmation page shows right after booking. The booking id is
-- a long random code that only the person who booked (and Derrick) has.
create or replace function public.get_booking_confirmation(p_booking_id text)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'booking',  public.booking_json(b.id),
    'customer', jsonb_build_object('id', c.id, 'name', c.name, 'email', c.email, 'created_at', c.created_at),
    'athletes', coalesce((
      select jsonb_agg(to_jsonb(a)) from public.athletes a
      join public.booking_athletes ba on ba.athlete_id = a.id where ba.booking_id = b.id), '[]'::jsonb),
    'credits_remaining', (
      select count(*) from public.session_credits sc where sc.purchase_id = b.purchase_id and sc.status = 'available'),
    'purchase', (
      select jsonb_build_object('amount_cents', p.amount_cents, 'sessions', p.sessions, 'session_minutes', p.session_minutes)
      from public.purchases p where p.id = b.purchase_id)
  )
  from public.bookings b join public.customers c on c.id = b.customer_id
  where b.id = p_booking_id;
$$;

-- Function permissions: internal helpers can't be called from the website.
revoke execute on function public.assert_slot_free(text, timestamptz, timestamptz) from public, anon, authenticated;
revoke execute on function public.booking_json(text) from public, anon, authenticated;
revoke execute on function public.create_booking(text, text, timestamptz, timestamptz, text) from public, anon, authenticated;
revoke execute on function public.release_expired_holds() from public, anon, authenticated;

-- The old checkout that marked purchases paid without any payment. Removed:
-- only the server may record a purchase now.
drop function if exists public.complete_checkout(text, text, timestamptz, text, text, text, jsonb, text, text);

-- Checkout: the website's server only (Supabase secret key). Never the browser.
revoke execute on function public.start_checkout(text, text, timestamptz, text, text, text, jsonb, text, text, boolean, text) from public, anon, authenticated;
revoke execute on function public.confirm_checkout(text, text) from public, anon, authenticated;
revoke execute on function public.release_checkout(text) from public, anon, authenticated;
grant  execute on function public.start_checkout(text, text, timestamptz, text, text, text, jsonb, text, text, boolean, text) to service_role;
revoke execute on function public.save_customer_and_athletes(text, text, text, jsonb, text) from public, anon, authenticated;
revoke execute on function public.book_free_assessment(text, text, timestamptz, text, text, text, jsonb, text, text, boolean) from public, anon, authenticated;
grant  execute on function public.book_free_assessment(text, text, timestamptz, text, text, text, jsonb, text, text, boolean) to service_role;
grant  execute on function public.confirm_checkout(text, text) to service_role;
grant  execute on function public.release_checkout(text) to service_role;

grant execute on function public.is_admin()       to anon, authenticated;
grant execute on function public.my_email()       to anon, authenticated;
grant execute on function public.my_customer_id() to anon, authenticated;
grant execute on function public.get_busy_times(timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.get_booking_confirmation(text) to anon, authenticated;
revoke execute on function public.book_with_credit(text, text, timestamptz, text, boolean, text) from public, anon;
grant  execute on function public.book_with_credit(text, text, timestamptz, text, boolean, text) to authenticated;
revoke execute on function public.cancel_booking(text) from public, anon;
grant  execute on function public.cancel_booking(text) to authenticated;

-- ------------------------------------------------------- gym requests
-- Visitors asking to train at a gym that isn't on the site (same as add-gym-requests.sql).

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

-- ------------------------------------------------------------ rate limits
-- Stops one person (or a script) from flooding the gym request form or
-- tying up the calendar with unpaid checkouts. Only the website's server
-- uses these (with the secret key); visitors can't read or change them.
-- IP addresses are never stored: only a scrambled code made from them.

create table if not exists public.rate_limit_hits (
  id         bigint generated always as identity primary key,
  kind       text not null,          -- which limit, e.g. 'gym-email'
  key        text not null,          -- scrambled email or IP address
  created_at timestamptz not null default now()
);
create index if not exists rate_limit_hits_lookup_idx on public.rate_limit_hits (kind, key, created_at);

alter table public.rate_limit_hits enable row level security;
revoke all on public.rate_limit_hits from anon, authenticated;

-- Counts one try. Returns false (and counts nothing) if this key already
-- used up its limit within the time window. Old entries are cleared out.
create or replace function public.rate_limit_take(p_kind text, p_key text, p_limit int, p_window_seconds int)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  n int;
begin
  -- One check at a time per key, so two quick clicks can't both slip through.
  perform pg_advisory_xact_lock(hashtext(p_kind || ':' || p_key));
  select count(*) into n from public.rate_limit_hits
    where kind = p_kind and key = p_key
      and created_at > now() - make_interval(secs => p_window_seconds);
  if n >= p_limit then
    return false;
  end if;
  insert into public.rate_limit_hits (kind, key) values (p_kind, p_key);
  delete from public.rate_limit_hits where created_at < now() - interval '2 days';
  return true;
end;
$$;

-- How many unpaid checkouts this email has holding a time slot right now.
create or replace function public.open_holds_for_email(p_email text)
returns int language sql stable security definer set search_path = ''
as $$
  select count(*)::int
  from public.bookings b join public.customers c on c.id = b.customer_id
  where c.email = lower(trim(p_email))
    and b.status = 'pending' and b.hold_expires_at > now();
$$;

revoke execute on function public.rate_limit_take(text, text, int, int) from public, anon, authenticated;
revoke execute on function public.open_holds_for_email(text) from public, anon, authenticated;
grant  execute on function public.rate_limit_take(text, text, int, int) to service_role;
grant  execute on function public.open_holds_for_email(text) to service_role;

-- ------------------------------------------------------------------ blog
-- Posts Derrick writes in the admin Blog tab, and their photos (same as add-blog.sql).

create table if not exists public.blog_posts (
  id           text primary key default gen_random_uuid()::text,
  title        text not null check (char_length(trim(title)) between 1 and 160),
  -- The end of the post's web address: /blog/<slug>
  slug         text not null unique check (char_length(slug) <= 80 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  summary      text not null default '' check (char_length(summary) <= 300),
  cover_path   text check (char_length(cover_path) <= 200),   -- a file in the blog-images bucket
  -- The post itself as structured data (never HTML). See lib/blog/content.ts.
  body         jsonb not null check (octet_length(body::text) <= 400000),
  status       text not null default 'draft' check (status in ('draft', 'published')),
  -- Boise date. A published post with a future date stays hidden until then.
  publish_date date,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (status = 'draft' or publish_date is not null)
);
create index if not exists blog_posts_live_idx on public.blog_posts (status, publish_date desc);

-- Visitors can read a post only once it's published and its date has come.
-- Only Derrick can see drafts, or add, change and delete posts.
alter table public.blog_posts enable row level security;
drop policy if exists "Anyone can read published" on public.blog_posts;
create policy "Anyone can read published" on public.blog_posts
  for select to anon, authenticated
  using (status = 'published' and publish_date <= (now() at time zone 'America/Boise')::date);
drop policy if exists "Admin can do everything" on public.blog_posts;
create policy "Admin can do everything" on public.blog_posts
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.blog_posts from anon;
grant select on public.blog_posts to anon;
grant select, insert, update, delete on public.blog_posts to authenticated;

-- Photos for posts. "public" means a photo can be shown on the site by its
-- web address; it does not let visitors list, add or delete files.
-- Images only, 5 MB each at most.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('blog-images', 'blog-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Blog images: admin only" on storage.objects;
create policy "Blog images: admin only" on storage.objects
  for all to authenticated
  using (bucket_id = 'blog-images' and public.is_admin())
  with check (bucket_id = 'blog-images' and public.is_admin());
