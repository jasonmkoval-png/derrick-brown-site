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
  status                     text not null default 'pending' check (status in ('pending', 'paid', 'refunded')),
  stripe_checkout_session_id text unique,   -- TODO: Stripe Checkout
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
  credit_id   text not null,                -- foreign key added below (circular with session_credits)
  package_id  text not null references public.packages(id),
  location_id text not null references public.locations(id),
  start_at    timestamptz not null,
  end_at      timestamptz not null,
  status      text not null default 'confirmed' check (status in ('confirmed', 'cancelled', 'completed')),
  notes       text,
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

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'bookings_credit_fk') then
    alter table public.bookings
      add constraint bookings_credit_fk foreign key (credit_id) references public.session_credits(id);
  end if;
end $$;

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
   '45 minutes of skill work to assess the athlete''s current skills, with specific feedback and guidance.',
   'Best starting point for new and younger athletes', 1, 1, 1, 45, 2000, null, false, null, 1),
  ('light', 'Light Package',
   'Five one-on-one sessions. Develop foundational skills and build a strong base for the future.',
   null, 1, 1, 5, 60, 18000, 'Recommended', true, null, 2),
  ('standard', 'Standard Package',
   'Ten one-on-one sessions. Build on a strong foundation and develop the skills that will take you to the next level.',
   null, 1, 1, 10, 75, 35000, null, false, null, 3),
  ('elite', 'Elite Package',
   'Twelve sessions for up to four athletes training together. Train with others and commit to long-term development.',
   'Small-group training', 1, 4, 12, 75, 35000, null, false, 'Best value', 4)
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

-- True only for Derrick's account, and only once its email is confirmed.
-- This is the single place that decides who the admin is.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where u.id = auth.uid()
      and lower(u.email) = 'apttmh.db@gmail.com'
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
alter table public.booking_settings   enable row level security;
alter table public.customers          enable row level security;
alter table public.athletes           enable row level security;
alter table public.purchases          enable row level security;
alter table public.purchase_athletes  enable row level security;
alter table public.bookings           enable row level security;
alter table public.booking_athletes   enable row level security;
alter table public.session_credits    enable row level security;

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

-- Customer data: Derrick sees and changes everything; a signed-in customer
-- can only READ their own rows. Customers make changes only through the
-- booking functions below, which check permissions themselves.
do $$
declare t text;
begin
  foreach t in array array[
    'customers', 'athletes', 'purchases', 'purchase_athletes', 'bookings', 'booking_athletes', 'session_credits'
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
-- "hint" (NOT_FOUND, VALIDATION, SLOT_TAKEN, NO_CREDITS, TOO_LATE) that the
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
      and b.start_at < p_end   + make_interval(mins => s.buffer_minutes)
      and b.end_at   > p_start - make_interval(mins => s.buffer_minutes)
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

-- Records a paid purchase and books its first session, all-or-nothing.
-- TODO: Stripe Checkout — once payments are real, only the Stripe webhook
-- (server, secret key) should call this, and only after payment succeeds.
create or replace function public.complete_checkout(
  p_package_id text,
  p_location_id text,
  p_start timestamptz,
  p_name text,
  p_email text,
  p_phone text,
  p_athletes jsonb,          -- [{ "name": "Sam", "age": 12, "skillLevel": "beginner" }, ...]
  p_notes text default null,
  p_stripe_checkout_session_id text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  pkg           public.packages;
  v_email       text := lower(trim(p_email));
  v_name        text := trim(p_name);
  v_phone       text := trim(p_phone);
  v_end         timestamptz;
  v_customer_id text;
  v_can_edit    boolean;
  v_purchase_id text;
  v_booking_id  text;
  v_credit_ids  text[];
  v_athlete_ids text[] := '{}';
  v_ath_id      text;
  v_ath_name    text;
  v_age         int;
  a             jsonb;
  n             int;
begin
  -- One booking at a time, so two people can't take the same slot.
  perform pg_advisory_xact_lock(hashtext('coach-derrick-bookings'));

  select * into pkg from public.packages where id = p_package_id and active;
  if not found then
    raise exception 'That package is no longer available.' using hint = 'NOT_FOUND';
  end if;

  n := coalesce(jsonb_array_length(p_athletes), 0);
  if n < pkg.athletes_min or n > pkg.athletes_max then
    raise exception 'The % is for %–% athletes.', pkg.name, pkg.athletes_min, pkg.athletes_max using hint = 'VALIDATION';
  end if;
  if coalesce(v_name, '') = '' or coalesce(v_phone, '') = ''
     or coalesce(v_email, '') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$' then
    raise exception 'Please enter your name, a valid email and your phone number.' using hint = 'VALIDATION';
  end if;

  v_end := p_start + make_interval(mins => pkg.session_minutes);
  perform public.assert_slot_free(p_location_id, p_start, v_end);

  -- Existing customers are matched by email. Their saved name, phone and
  -- athlete details are only updated when they (or Derrick) are signed in,
  -- so a visitor can't change someone else's details by typing their email.
  select id into v_customer_id from public.customers where email = v_email;
  v_can_edit := v_customer_id is null or public.is_admin() or public.my_email() = v_email;
  if v_customer_id is null then
    insert into public.customers (name, email, phone) values (v_name, v_email, v_phone)
      returning id into v_customer_id;
  elsif v_can_edit then
    update public.customers set name = v_name, phone = v_phone where id = v_customer_id;
  end if;

  for a in select * from jsonb_array_elements(p_athletes) loop
    v_ath_name := trim(a->>'name');
    v_age := (a->>'age')::int;
    if coalesce(v_ath_name, '') = '' or v_age is null or v_age not between 3 and 99
       or coalesce(a->>'skillLevel', '') not in ('beginner', 'intermediate', 'advanced') then
      raise exception 'Please check each athlete''s name, age and skill level.' using hint = 'VALIDATION';
    end if;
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

  -- TODO: Stripe Checkout — status is 'paid' because payment is mocked.
  insert into public.purchases (customer_id, package_id, amount_cents, status, stripe_checkout_session_id)
    values (v_customer_id, pkg.id, pkg.price_cents, 'paid', p_stripe_checkout_session_id)
    returning id into v_purchase_id;
  insert into public.purchase_athletes (purchase_id, athlete_id)
    select v_purchase_id, unnest(v_athlete_ids);

  with ins as (
    insert into public.session_credits (purchase_id, customer_id, package_id)
      select v_purchase_id, v_customer_id, pkg.id from generate_series(1, pkg.sessions)
      returning id
  )
  select array_agg(id) into v_credit_ids from ins;

  v_booking_id := public.create_booking(v_credit_ids[1], p_location_id, p_start, v_end, p_notes);

  return jsonb_build_object(
    'customer_id', v_customer_id,
    'athlete_ids', to_jsonb(v_athlete_ids),
    'purchase',    (select to_jsonb(p) from public.purchases p where p.id = v_purchase_id),
    'credit_ids',  to_jsonb(v_credit_ids),
    'booking',     public.booking_json(v_booking_id)
  );
end $$;

-- Books one remaining session of a package (from /account). Only the
-- customer who owns the package, or Derrick, can do this.
create or replace function public.book_with_credit(
  p_purchase_id text, p_location_id text, p_start timestamptz, p_notes text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  p           public.purchases;
  pkg         public.packages;
  v_credit_id text;
  v_end       timestamptz;
begin
  perform pg_advisory_xact_lock(hashtext('coach-derrick-bookings'));

  select * into p from public.purchases where id = p_purchase_id and status = 'paid';
  if not found or not (public.is_admin() or p.customer_id = public.my_customer_id()) then
    raise exception 'Purchase not found.' using hint = 'NOT_FOUND';
  end if;
  select * into pkg from public.packages where id = p.package_id;

  select id into v_credit_id from public.session_credits
    where purchase_id = p.id and status = 'available' order by id limit 1 for update;
  if v_credit_id is null then
    raise exception 'There are no sessions left on this package.' using hint = 'NO_CREDITS';
  end if;

  v_end := p_start + make_interval(mins => pkg.session_minutes);
  perform public.assert_slot_free(p_location_id, p_start, v_end);
  return public.booking_json(public.create_booking(v_credit_id, p_location_id, p_start, v_end, p_notes));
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
  if not found or not (public.is_admin() or b.customer_id = public.my_customer_id()) then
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
      select count(*) from public.session_credits sc where sc.purchase_id = b.purchase_id and sc.status = 'available')
  )
  from public.bookings b join public.customers c on c.id = b.customer_id
  where b.id = p_booking_id;
$$;

-- Function permissions: internal helpers can't be called from the website.
revoke execute on function public.assert_slot_free(text, timestamptz, timestamptz) from public, anon, authenticated;
revoke execute on function public.booking_json(text) from public, anon, authenticated;
revoke execute on function public.create_booking(text, text, timestamptz, timestamptz, text) from public, anon, authenticated;

grant execute on function public.is_admin()       to anon, authenticated;
grant execute on function public.my_email()       to anon, authenticated;
grant execute on function public.my_customer_id() to anon, authenticated;
grant execute on function public.complete_checkout(text, text, timestamptz, text, text, text, jsonb, text, text) to anon, authenticated;
grant execute on function public.get_busy_times(timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.get_booking_confirmation(text) to anon, authenticated;
revoke execute on function public.book_with_credit(text, text, timestamptz, text) from public, anon;
grant  execute on function public.book_with_credit(text, text, timestamptz, text) to authenticated;
revoke execute on function public.cancel_booking(text) from public, anon;
grant  execute on function public.cancel_booking(text) to authenticated;
