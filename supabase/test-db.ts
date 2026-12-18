/**
 * TEST DATABASE (tests only, never used by the website).
 *
 * Runs the real supabase/schema.sql in PGlite, a small Postgres that lives
 * inside the test run, so the database rules (prices, the one free
 * assessment per client, what existing customers keep) are tested exactly
 * as Supabase runs them. Supabase's own built-in parts that the schema uses
 * (sign-in users, photo storage, roles) are replaced by small stand-ins.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { addDays, toLocalDate, weekdayOf, zonedTimeToUtc } from "@/lib/time";

const SUPABASE_STAND_INS = `
create role anon; create role authenticated; create role service_role;
create schema auth;
create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql stable
  as $$ select nullif(current_setting('request.jwt.sub', true), '')::uuid $$;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text);
alter table storage.objects enable row level security;
`;

export const sqlFile = (name: string) => readFileSync(fileURLToPath(new URL(`./${name}`, import.meta.url)), "utf8");

/** A fresh database with schema.sql loaded (packages, gyms and sample hours included). */
export async function freshDb(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(SUPABASE_STAND_INS);
  await db.exec(sqlFile("schema.sql"));
  return db;
}

/** Calls a database function and returns its result (or throws its error, with .hint). */
export async function call<T = unknown>(db: PGlite, fn: string, args: Record<string, unknown>): Promise<T> {
  const names = Object.keys(args);
  const params = names.map((n, i) => `${n} => $${i + 1}`).join(", ");
  const values = names.map((n) => {
    const v = args[n];
    return v !== null && typeof v === "object" && !(v instanceof Date) ? JSON.stringify(v) : v;
  });
  const res = await db.query<{ r: T }>(`select public.${fn}(${params}) as r`, values);
  return res.rows[0]?.r as T;
}

/** The error code ("hint") a database call fails with, e.g. ALREADY_USED. */
export async function hintOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    return (e as { hint?: string }).hint ?? `no hint: ${(e as Error).message}`;
  }
  return "no error";
}

/**
 * Bookable start times at Prolab (sample hours: Mondays and Wednesdays,
 * 4–8 PM Boise time), from 3 days ahead: 4:00 PM and 6:00 PM each day,
 * far enough apart for any session length plus the buffer.
 */
export function prolabSlots(count: number): string[] {
  const out: string[] = [];
  for (let date = addDays(toLocalDate(new Date()), 3); out.length < count; date = addDays(date, 1)) {
    if (weekdayOf(date) !== 1 && weekdayOf(date) !== 3) continue;
    out.push(zonedTimeToUtc(date, "16:00").toISOString(), zonedTimeToUtc(date, "18:00").toISOString());
  }
  return out.slice(0, count);
}

export const athletes = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ name: `Player ${i + 1}`, age: 10 + i, skillLevel: "beginner" }));

/** Arguments shared by start_checkout and book_free_assessment. */
export function bookingArgs(packageId: string, start: string, over: Record<string, unknown> = {}) {
  return {
    p_package_id: packageId,
    p_location_id: "prolab",
    p_start: start,
    p_name: "Pat Parent",
    p_email: "pat@example.com",
    p_phone: "(208) 555-0100",
    p_athletes: athletes(1),
    p_notes: null,
    p_signed_in_email: null,
    ...over,
  };
}

/** Signs a customer in (for functions that check who is calling, like book_with_credit). */
export async function signIn(db: PGlite, email: string): Promise<void> {
  const id = crypto.randomUUID();
  await db.query("insert into auth.users (id, email, email_confirmed_at) values ($1, $2, now())", [id, email]);
  await db.query("select set_config('request.jwt.sub', $1, false)", [id]);
}
