-- =====================================================================
-- Coach Derrick: DRAFT Supabase schema. NOT RUN YET.
--
-- Matches the TypeScript types in lib/types.ts (snake_case here,
-- camelCase in TypeScript). When connecting Supabase:
--   1. Review this file, then run it in the Supabase SQL editor.
--   2. Replace the function bodies in lib/data/index.ts with queries.
--   3. Add Row Level Security policies (see notes at the bottom).
--
-- Times: "timestamptz" columns are instants (stored in UTC).
-- Rule times ("time" / "date" columns) are America/Boise wall-clock values.
-- Money: integer cents.
-- =====================================================================

create extension if not exists btree_gist; -- for the no-double-booking constraint

-- ------------------------------------------------------------ catalog

create table packages (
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
  active          boolean not null default true,
  sort_order      int not null default 0
);

create table locations (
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
create table availability_rules (
  id          text primary key default gen_random_uuid()::text,
  location_id text not null references locations(id) on delete cascade,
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

create table blocked_times (
  id          text primary key default gen_random_uuid()::text,
  location_id text references locations(id) on delete cascade,  -- null = every location
  start_at    timestamptz not null,
  end_at      timestamptz not null,
  reason      text,
  check (end_at > start_at)
);

-- Single-row settings table.
create table booking_settings (
  id                    boolean primary key default true check (id),
  min_notice_hours      int not null default 24  check (min_notice_hours >= 0),
  buffer_minutes        int not null default 15  check (buffer_minutes >= 0),
  slot_interval_minutes int not null default 30  check (slot_interval_minutes >= 5),
  max_advance_days      int not null default 60  check (max_advance_days >= 1)
);
insert into booking_settings default values;

-- ------------------------------------------------- people & bookings

create table customers (
  id         text primary key default gen_random_uuid()::text,
  -- TODO: Supabase Auth — link to auth.users once sign-in exists.
  user_id    uuid unique references auth.users(id) on delete set null,
  name       text not null,
  email      text not null unique,          -- store lowercased
  phone      text not null,
  created_at timestamptz not null default now()
);

create table athletes (
  id          text primary key default gen_random_uuid()::text,
  customer_id text not null references customers(id) on delete cascade,
  name        text not null,
  age         int  not null check (age between 3 and 99),
  skill_level text not null check (skill_level in ('beginner', 'intermediate', 'advanced')),
  created_at  timestamptz not null default now()
);

create table purchases (
  id                         text primary key default gen_random_uuid()::text,
  customer_id                text not null references customers(id),
  package_id                 text not null references packages(id),
  amount_cents               int  not null check (amount_cents >= 0),
  status                     text not null default 'pending' check (status in ('pending', 'paid', 'refunded')),
  stripe_checkout_session_id text unique,   -- TODO: Stripe Checkout
  created_at                 timestamptz not null default now()
);

-- Purchase.athleteIds in TypeScript.
create table purchase_athletes (
  purchase_id text not null references purchases(id) on delete cascade,
  athlete_id  text not null references athletes(id) on delete cascade,
  primary key (purchase_id, athlete_id)
);

create table bookings (
  id          text primary key default gen_random_uuid()::text,
  customer_id text not null references customers(id),
  purchase_id text not null references purchases(id),
  credit_id   text not null,                -- FK added below (circular with session_credits)
  package_id  text not null references packages(id),
  location_id text not null references locations(id),
  start_at    timestamptz not null,
  end_at      timestamptz not null,
  status      text not null default 'confirmed' check (status in ('confirmed', 'cancelled', 'completed')),
  notes       text,
  created_at  timestamptz not null default now(),
  check (end_at > start_at),
  -- Database-level guarantee: no two active sessions overlap, at any gym.
  -- (The app also adds the buffer; this is the last line of defence.)
  exclude using gist (tstzrange(start_at, end_at) with &&) where (status <> 'cancelled')
);

-- Booking.athleteIds in TypeScript.
create table booking_athletes (
  booking_id text not null references bookings(id) on delete cascade,
  athlete_id text not null references athletes(id) on delete cascade,
  primary key (booking_id, athlete_id)
);

create table session_credits (
  id          text primary key default gen_random_uuid()::text,
  purchase_id text not null references purchases(id) on delete cascade,
  customer_id text not null references customers(id),
  package_id  text not null references packages(id),
  status      text not null default 'available' check (status in ('available', 'booked', 'used')),
  booking_id  text unique references bookings(id) on delete set null
);

alter table bookings
  add constraint bookings_credit_fk foreign key (credit_id) references session_credits(id);

create index on bookings (start_at);
create index on bookings (customer_id);
create index on session_credits (purchase_id, status);
create index on availability_rules (location_id);

-- ------------------------------------------------------------ security
-- TODO: enable Row Level Security before going live, e.g.
--   alter table <each table> enable row level security;
-- Public (anon) can read: packages, locations (active), availability_rules,
--   blocked_times (start/end only), booking_settings, and booking start/end
--   times (via a view or RPC that hides customer details).
-- Customers can read their own customers/athletes/purchases/credits/bookings
--   (match customers.user_id = auth.uid()).
-- Only Derrick (admin role) can write rules, blocks, settings and locations.
-- Purchases/credits/first booking are created by the Stripe webhook on the
--   server using the service role key, inside one transaction (RPC).
