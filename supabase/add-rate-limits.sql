-- Rate limits: protects the gym request form and checkout from spam.
-- Run this once in Supabase → SQL Editor (safe to run again).
-- It's also at the end of schema.sql, for new setups.
--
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

-- Tell Supabase's API about the change right away (otherwise it can say
-- "Could not find the function ... in the schema cache" for a while).
notify pgrst, 'reload schema';
