-- =====================================================================
-- NEW PACKAGES AND PRICES (December 2026) + the free Assessment.
--
-- HOW TO RUN: Supabase dashboard → SQL Editor → New query → paste this
-- whole file → Run. Run it ONCE, right before deploying the new website
-- code. It is safe to run again. Everything here is also in schema.sql,
-- for new setups.
--
-- What it does, in this order (all or nothing):
--   1. Every existing purchase gets its own copy of its session count and
--      session length, taken from the packages as they are NOW. From then
--      on, changing a package never changes what someone already bought:
--      a Standard bought with 10 × 75 min stays 10 × 75 min, and a checkout
--      someone is paying for right now still gets the old session count.
--   2. Adds the "one free assessment per client" list, and puts on it
--      everyone who already had a paid ($20) assessment.
--   3. Adds the optional "Planning to bring anyone?" answer to bookings,
--      and Derrick's private attendance records (admin only).
--   4. Updates the 4 packages: new sessions, prices and wording, one athlete
--      per booking (teammates come at no extra cost; Derrick records who
--      actually came). Purchases that already list several athletes keep
--      booking all of them.
--   5. Replaces the booking functions: checkout uses each purchase's own
--      copy, and free packages are booked without Stripe. Also fixes
--      booking a remaining session from /account, which saved the booking
--      but sent nothing back to the website (so it showed an error).
--
-- Bookings already on the calendar keep their own start and end times and
-- are not changed.
-- =====================================================================

begin;

-- ----------------------------------- 1. purchases keep what was bought

alter table public.purchases add column if not exists sessions int check (sessions >= 1);
alter table public.purchases add column if not exists session_minutes int check (session_minutes between 15 and 240);
alter table public.purchases add column if not exists policies_accepted_at timestamptz;

-- Must run BEFORE the packages change below.
update public.purchases p
  set sessions = coalesce(p.sessions, pk.sessions), session_minutes = coalesce(p.session_minutes, pk.session_minutes)
  from public.packages pk
  where pk.id = p.package_id and (p.sessions is null or p.session_minutes is null);
alter table public.purchases alter column sessions set not null;
alter table public.purchases alter column session_minutes set not null;

-- ------------------------------------- 2. one free assessment per client

create table if not exists public.free_assessment_claims (
  email       text primary key check (email = lower(trim(email)) and email <> ''),
  purchase_id text not null references public.purchases(id) on delete cascade,
  created_at  timestamptz not null default now()
);

alter table public.free_assessment_claims enable row level security;
drop policy if exists "Admin can do everything" on public.free_assessment_claims;
create policy "Admin can do everything" on public.free_assessment_claims
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.free_assessment_claims from anon;
grant select, insert, update, delete on public.free_assessment_claims to authenticated;

-- Anyone who already had a paid assessment has had their one assessment.
insert into public.free_assessment_claims (email, purchase_id, created_at)
  select distinct on (c.email) c.email, p.id, p.created_at
  from public.purchases p join public.customers c on c.id = p.customer_id
  where p.package_id = 'assessment' and p.status = 'paid'
  order by c.email, p.created_at
  on conflict (email) do nothing;

-- ------------------------- 3. "bringing anyone?" and attendance records

alter table public.bookings add column if not exists bringing_others boolean;
alter table public.bookings add column if not exists bringing_note text check (char_length(bringing_note) <= 300);

-- How many athletes actually came: Derrick's own records, admin only.
create table if not exists public.session_attendance (
  id               text primary key default gen_random_uuid()::text,
  booking_id       text unique references public.bookings(id) on delete cascade,
  admin_session_id text unique references public.admin_sessions(id) on delete cascade,
  attended         int not null check (attended between 0 and 50),
  updated_at       timestamptz not null default now(),
  check ((booking_id is null) <> (admin_session_id is null))
);

alter table public.session_attendance enable row level security;
drop policy if exists "Admin can do everything" on public.session_attendance;
create policy "Admin can do everything" on public.session_attendance
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.session_attendance from anon;
grant select, insert, update, delete on public.session_attendance to authenticated;

-- ------------------------------------------------------- 4. the packages
-- All sessions 60 minutes, one athlete per booking.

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

insert into public.packages
  (id, name, description, note, athletes_min, athletes_max, sessions, session_minutes, price_cents, badge, highlight, value_tag, active, sort_order)
values
  ('assessment', 'Assessment & Evaluation',
   'A free 60-minute session where Derrick sees where the athlete''s game is today, then gives specific feedback and a plan for what to work on next. One per client.',
   'Best starting point for new and younger athletes', 1, 1, 1, 60, 0, null, false, null, true, 1),
  ('light', 'Light Package',
   'Four sessions to develop foundational skills and build a strong base for the future. Players get better training together, so bring teammates at no extra cost.',
   null, 1, 1, 4, 60, 20000, 'Recommended', true, null, true, 2),
  ('standard', 'Standard Package',
   'Eight sessions to build on a strong foundation and develop the skills that will take you to the next level. Come on your own or bring teammates at no extra cost.',
   null, 1, 1, 8, 60, 36000, null, false, null, true, 3),
  ('elite', 'Elite Package',
   'Twelve sessions for athletes committed to long-term development. Players push each other and get better together, so bring teammates at no extra cost.',
   null, 1, 1, 12, 60, 48000, null, false, 'Best value', true, 4)
on conflict (id) do update set
  name = excluded.name, description = excluded.description, note = excluded.note,
  athletes_min = excluded.athletes_min, athletes_max = excluded.athletes_max,
  sessions = excluded.sessions, session_minutes = excluded.session_minutes, price_cents = excluded.price_cents,
  badge = excluded.badge, highlight = excluded.highlight, value_tag = excluded.value_tag,
  active = excluded.active, sort_order = excluded.sort_order;

-- --------------------------------------------------- 5. booking functions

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

revoke execute on function public.save_customer_and_athletes(text, text, text, jsonb, text) from public, anon, authenticated;
revoke execute on function public.start_checkout(text, text, timestamptz, text, text, text, jsonb, text, text, boolean, text) from public, anon, authenticated;
grant  execute on function public.start_checkout(text, text, timestamptz, text, text, text, jsonb, text, text, boolean, text) to service_role;
revoke execute on function public.book_free_assessment(text, text, timestamptz, text, text, text, jsonb, text, text, boolean) from public, anon, authenticated;
grant  execute on function public.book_free_assessment(text, text, timestamptz, text, text, text, jsonb, text, text, boolean) to service_role;
revoke execute on function public.confirm_checkout(text, text) from public, anon, authenticated;
grant  execute on function public.confirm_checkout(text, text) to service_role;
revoke execute on function public.book_with_credit(text, text, timestamptz, text, boolean, text) from public, anon;
grant  execute on function public.book_with_credit(text, text, timestamptz, text, boolean, text) to authenticated;
grant  execute on function public.get_booking_confirmation(text) to anon, authenticated;

commit;
