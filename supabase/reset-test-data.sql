-- RESET TEST DATA: run once, right before the site goes live.
-- Supabase → SQL Editor → New query → paste this → Run.
--
-- DELETES (cannot be undone): every customer, athlete, booking, purchase,
-- session credit, free assessment record, session Derrick added himself,
-- and gym request.
-- KEEPS: packages, gyms, opening hours, time off, settings, and logins.
--
-- Also, afterwards: Supabase → Authentication → Users, delete the test
-- customer accounts. KEEP apttmh.db@gmail.com (Derrick's admin login).
-- Test Stripe payments stay in Stripe's test mode; nothing to clean up there.
--
-- To also clear time off, add  public.blocked_times,  to the list below.

truncate table
  public.free_assessment_claims,
  public.booking_athletes,
  public.bookings,
  public.session_credits,
  public.purchase_athletes,
  public.purchases,
  public.athletes,
  public.customers,
  public.admin_sessions,
  public.gym_requests;
