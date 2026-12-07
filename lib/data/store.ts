/**
 * MOCK storage. Keeps the whole "database" as one JSON object in the
 * browser's localStorage, so bookings survive a page refresh while there is
 * no real backend.
 *
 * - In the browser: read/written under STORAGE_KEY.
 * - On the server and in tests: an in-memory copy of the seed data.
 *
 * TODO: Supabase — this file goes away. lib/data/index.ts will query
 * Supabase tables (supabase/schema.sql) instead of calling load()/save().
 */
import type {
  Athlete,
  AvailabilityRule,
  BlockedTime,
  Booking,
  BookingSettings,
  Customer,
  Location,
  Purchase,
  SessionCredit,
} from "@/lib/types";
import { createSeed } from "./seed";

export type MockDb = {
  version: 1;
  locations: Location[];
  rules: AvailabilityRule[];
  blocked: BlockedTime[];
  settings: BookingSettings;
  customers: Customer[];
  athletes: Athlete[];
  purchases: Purchase[];
  credits: SessionCredit[];
  bookings: Booking[];
};

export const STORAGE_KEY = "coach-derrick:mock-db:v1";
/** Fired on window when the mock data changes, so open pages can refresh. */
export const CHANGE_EVENT = "coach-derrick:data-changed";

let memory: MockDb | null = null;

function hasStorage(): boolean {
  try {
    return typeof window !== "undefined" && !!window.localStorage;
  } catch {
    return false; // e.g. storage disabled in private mode
  }
}

export function load(): MockDb {
  if (hasStorage()) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as MockDb;
        if (parsed?.version === 1) return parsed;
      }
    } catch {
      // Corrupt data: fall through and start fresh.
    }
    const seed = createSeed();
    save(seed, { silent: true });
    return seed;
  }
  memory ??= createSeed();
  // Hand out a copy, like reading from a real database: changes only count
  // once save() is called, so a failed update never leaves half-written data.
  return structuredClone(memory);
}

export function save(db: MockDb, opts: { silent?: boolean } = {}): void {
  if (hasStorage()) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      memory = db; // storage full or blocked: keep it for this page view
    }
    if (!opts.silent) window.dispatchEvent(new Event(CHANGE_EVENT));
    return;
  }
  memory = db;
}

/** Read, change, save in one step. */
export function update<T>(fn: (db: MockDb) => T): T {
  const db = load();
  const result = fn(db);
  save(db);
  return result;
}

/** Wipe all mock data back to the starting sample (used by /admin and tests). */
export function resetMockDb(): void {
  if (hasStorage()) window.localStorage.removeItem(STORAGE_KEY);
  memory = null;
  if (hasStorage()) window.dispatchEvent(new Event(CHANGE_EVENT));
}
