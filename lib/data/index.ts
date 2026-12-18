/**
 * DATA ACCESS — the only module the UI uses to read or change data.
 *
 * Every function talks to Supabase (tables and functions in
 * supabase/schema.sql). Row Level Security in the database decides what the
 * current visitor may see or change:
 * - anyone: packages, gyms, opening hours, settings, open slots, booking;
 * - a signed-in customer: their own account, booking and cancelling;
 * - Derrick (admin): everything.
 *
 * Function names, inputs and outputs match the earlier mock version, so
 * pages and components didn't change.
 */
import type { PostgrestError } from "@supabase/supabase-js";
import { getAvailableSlots as computeSlots, lastBookableDate } from "@/lib/availability";
import { supabase } from "@/lib/supabase";
import { addDays, formatTime, isValidDate, timeToMinutes, toLocalDate, zonedTimeToUtc } from "@/lib/time";
import type {
  Athlete,
  AvailabilityRule,
  BlockedTime,
  Booking,
  BookingSettings,
  Customer,
  GymRequest,
  Location,
  ManualSession,
  Package,
  Purchase,
  SessionCredit,
  SkillLevel,
  Slot,
  Weekday,
} from "@/lib/types";
import { isExpiredHold } from "@/lib/types";

/** Fired on window after a change, so open screens reload their data. */
export const CHANGE_EVENT = "coach-derrick:data-changed";

function changed() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Error with a message that is safe to show to the visitor. */
export class DataError extends Error {
  constructor(
    public code: "NOT_FOUND" | "VALIDATION" | "SLOT_TAKEN" | "NO_CREDITS" | "TOO_LATE" | "NOT_ALLOWED",
    message: string,
  ) {
    super(message);
    this.name = "DataError";
  }
}

const NOT_ALLOWED = "You need to be signed in as Derrick to make this change.";
const SLOT_TAKEN = "Sorry, that time was just taken or is no longer available. Please pick another time.";

/** Turns a database error into a DataError with a friendly message. */
function fail(error: PostgrestError): never {
  const hint = error.hint as DataError["code"] | null;
  if (hint && ["NOT_FOUND", "VALIDATION", "SLOT_TAKEN", "NO_CREDITS", "TOO_LATE"].includes(hint)) {
    throw new DataError(hint, error.message);
  }
  if (error.code === "23P01") throw new DataError("SLOT_TAKEN", SLOT_TAKEN); // overlapping sessions
  if (error.code === "42501") throw new DataError("NOT_ALLOWED", NOT_ALLOWED); // blocked by security rules
  if (error.code === "23514") throw new DataError("VALIDATION", "One of the values is out of range.");
  throw new Error(`Database error: ${error.message}`);
}

/** Unwraps a Supabase result, throwing on error. */
function must<T>(res: { data: T | null; error: PostgrestError | null }): T {
  if (res.error) fail(res.error);
  return res.data as T;
}

/**
 * For updates and deletes: the database silently skips rows the visitor
 * isn't allowed to change, so "no rows changed" means not allowed.
 */
function mustChange<T>(res: { data: T[] | null; error: PostgrestError | null }): T {
  const rows = must(res);
  if (!rows || rows.length === 0) throw new DataError("NOT_ALLOWED", NOT_ALLOWED);
  return rows[0];
}

// ======================================================= row ↔ type mapping
// The database uses snake_case and UTC timestamps; the app uses camelCase
// and ISO strings ending in "Z".

const iso = (s: string) => new Date(s).toISOString();
const hhmm = (t: string) => t.slice(0, 5); // "16:00:00" → "16:00"

type PackageRow = {
  id: string;
  name: string;
  description: string;
  athletes_min: number;
  athletes_max: number;
  sessions: number;
  session_minutes: number;
  price_cents: number;
  badge: string | null;
  highlight: boolean;
  note: string | null;
  value_tag: string | null;
  active: boolean;
  sort_order: number;
};
const toPackage = (r: PackageRow): Package => ({
  id: r.id,
  name: r.name,
  description: r.description,
  athletesMin: r.athletes_min,
  athletesMax: r.athletes_max,
  sessions: r.sessions,
  sessionMinutes: r.session_minutes,
  priceCents: r.price_cents,
  badge: r.badge ?? undefined,
  highlight: r.highlight,
  note: r.note ?? undefined,
  valueTag: r.value_tag ?? undefined,
  active: r.active,
  sortOrder: r.sort_order,
});

type LocationRow = Omit<Location, "sortOrder"> & { sort_order: number };
const toLocation = (r: LocationRow): Location => ({
  id: r.id,
  name: r.name,
  street: r.street,
  city: r.city,
  state: r.state,
  zip: r.zip,
  active: r.active,
  sortOrder: r.sort_order,
});

type RuleRow = {
  id: string;
  location_id: string;
  kind: "weekly" | "date";
  weekday: number | null;
  date: string | null;
  start_time: string;
  end_time: string;
  active: boolean;
};
const toRule = (r: RuleRow): AvailabilityRule => {
  const base = { id: r.id, locationId: r.location_id, startTime: hhmm(r.start_time), endTime: hhmm(r.end_time), active: r.active };
  return r.kind === "weekly"
    ? { ...base, kind: "weekly", weekday: r.weekday as Weekday }
    : { ...base, kind: "date", date: r.date as string };
};

type BlockRow = { id: string; location_id: string | null; start_at: string; end_at: string; reason: string | null };
const toBlock = (r: BlockRow): BlockedTime => ({
  id: r.id,
  locationId: r.location_id,
  start: iso(r.start_at),
  end: iso(r.end_at),
  reason: r.reason ?? undefined,
});

type SettingsRow = {
  min_notice_hours: number;
  buffer_minutes: number;
  slot_interval_minutes: number;
  max_advance_days: number;
};
const toSettings = (r: SettingsRow): BookingSettings => ({
  minNoticeHours: r.min_notice_hours,
  bufferMinutes: r.buffer_minutes,
  slotIntervalMinutes: r.slot_interval_minutes,
  maxAdvanceDays: r.max_advance_days,
});

type CustomerRow = { id: string; name: string; email: string; phone?: string | null; created_at: string };
const toCustomer = (r: CustomerRow): Customer => ({
  id: r.id,
  name: r.name,
  email: r.email,
  phone: r.phone ?? "",
  createdAt: iso(r.created_at),
});

type AthleteRow = { id: string; customer_id: string; name: string; age: number; skill_level: SkillLevel; created_at: string };
const toAthlete = (r: AthleteRow): Athlete => ({
  id: r.id,
  customerId: r.customer_id,
  name: r.name,
  age: r.age,
  skillLevel: r.skill_level,
  createdAt: iso(r.created_at),
});

type PurchaseRow = {
  id: string;
  customer_id: string;
  package_id: string;
  amount_cents: number;
  sessions: number;
  session_minutes: number;
  status: Purchase["status"];
  stripe_checkout_session_id: string | null;
  created_at: string;
};
const toPurchase = (r: PurchaseRow, athleteIds: string[]): Purchase => ({
  id: r.id,
  customerId: r.customer_id,
  packageId: r.package_id,
  athleteIds,
  amountCents: r.amount_cents,
  sessions: r.sessions,
  sessionMinutes: r.session_minutes,
  status: r.status,
  stripeCheckoutSessionId: r.stripe_checkout_session_id ?? undefined,
  createdAt: iso(r.created_at),
});

type CreditRow = {
  id: string;
  purchase_id: string;
  customer_id: string;
  package_id: string;
  status: SessionCredit["status"];
  booking_id: string | null;
};

type BookingRow = {
  id: string;
  customer_id: string;
  purchase_id: string;
  credit_id: string | null;
  package_id: string;
  location_id: string;
  start_at: string;
  end_at: string;
  status: Booking["status"];
  hold_expires_at?: string | null;
  notes: string | null;
  bringing_others?: boolean | null;
  bringing_note?: string | null;
  created_at: string;
};
const toBooking = (r: BookingRow, athleteIds: string[]): Booking => ({
  id: r.id,
  customerId: r.customer_id,
  purchaseId: r.purchase_id,
  creditId: r.credit_id,
  packageId: r.package_id,
  locationId: r.location_id,
  athleteIds,
  start: iso(r.start_at),
  end: iso(r.end_at),
  status: r.status,
  holdExpiresAt: r.hold_expires_at ? iso(r.hold_expires_at) : undefined,
  notes: r.notes ?? undefined,
  bringingOthers: r.bringing_others ?? null,
  bringingNote: r.bringing_note ?? undefined,
  createdAt: iso(r.created_at),
});

/** A session's attendance record as the database embeds it (one row, or none). */
type AttendanceEmbed = { attended: number } | { attended: number }[] | null | undefined;
const attendedOf = (a: AttendanceEmbed): number | null => (Array.isArray(a) ? a[0]?.attended : a?.attended) ?? null;

/** Start and end (exclusive) of a range of local dates, as UTC instants. */
function dayRange(fromDate: string, toDate: string) {
  return {
    from: zonedTimeToUtc(fromDate, "00:00").toISOString(),
    to: zonedTimeToUtc(addDays(toDate, 1), "00:00").toISOString(),
  };
}

// =============================================================== catalog

export async function getPackages(): Promise<Package[]> {
  const rows = must(await supabase().from("packages").select("*").eq("active", true).order("sort_order"));
  return (rows as PackageRow[]).map(toPackage);
}

export async function getPackage(id: string): Promise<Package | null> {
  const row = must(await supabase().from("packages").select("*").eq("id", id).eq("active", true).maybeSingle());
  return row ? toPackage(row as PackageRow) : null;
}

/** Every package, including retired ones (for showing past purchases). */
async function getAllPackages(): Promise<Map<string, Package>> {
  const rows = must(await supabase().from("packages").select("*"));
  return new Map((rows as PackageRow[]).map((r) => [r.id, toPackage(r)]));
}

export async function getLocations(opts: { includeInactive?: boolean } = {}): Promise<Location[]> {
  let q = supabase().from("locations").select("*");
  if (!opts.includeInactive) q = q.eq("active", true);
  const rows = must(await q.order("sort_order"));
  return (rows as LocationRow[]).map(toLocation);
}

export async function getLocation(id: string): Promise<Location | null> {
  const row = must(await supabase().from("locations").select("*").eq("id", id).maybeSingle());
  return row ? toLocation(row as LocationRow) : null;
}

export type LocationInput = Omit<Location, "id" | "sortOrder"> & { id?: string };

export async function saveLocation(input: LocationInput): Promise<Location> {
  const name = input.name.trim();
  const street = input.street.trim();
  const city = input.city.trim();
  const state = input.state.trim().toUpperCase();
  const zip = input.zip.trim();
  if (!name || !street || !city) throw new DataError("VALIDATION", "Name, street and city are required.");
  if (!/^[A-Z]{2}$/.test(state)) throw new DataError("VALIDATION", "State must be a 2-letter code, e.g. ID.");
  if (!/^\d{5}(-\d{4})?$/.test(zip)) throw new DataError("VALIDATION", "ZIP must be 5 digits.");

  const fields = { name, street, city, state, zip, active: input.active };
  let row: LocationRow;
  if (input.id) {
    row = mustChange(await supabase().from("locations").update(fields).eq("id", input.id).select());
  } else {
    const last = must(
      await supabase().from("locations").select("sort_order").order("sort_order", { ascending: false }).limit(1),
    ) as { sort_order: number }[];
    const sort_order = (last[0]?.sort_order ?? 0) + 1;
    row = must(await supabase().from("locations").insert({ ...fields, sort_order }).select().single());
  }
  changed();
  return toLocation(row);
}

export async function setLocationActive(id: string, active: boolean): Promise<void> {
  mustChange(await supabase().from("locations").update({ active }).eq("id", id).select());
  changed();
}

// ========================================================== availability

export async function getAvailabilityRules(locationId?: string): Promise<AvailabilityRule[]> {
  let q = supabase().from("availability_rules").select("*");
  if (locationId) q = q.eq("location_id", locationId);
  const rows = must(await q);
  return (rows as RuleRow[]).map(toRule);
}

export type AvailabilityRuleInput =
  | (Omit<Extract<AvailabilityRule, { kind: "weekly" }>, "id"> & { id?: string })
  | (Omit<Extract<AvailabilityRule, { kind: "date" }>, "id"> & { id?: string });

export async function saveAvailabilityRule(input: AvailabilityRuleInput): Promise<AvailabilityRule> {
  let start: number;
  let end: number;
  try {
    start = timeToMinutes(input.startTime);
    end = timeToMinutes(input.endTime);
  } catch {
    throw new DataError("VALIDATION", "Enter start and end times as HH:MM.");
  }
  if (end <= start) throw new DataError("VALIDATION", "End time must be after start time.");
  if (input.kind === "date" && !isValidDate(input.date)) throw new DataError("VALIDATION", "Pick a valid date.");
  if (input.kind === "weekly" && !(input.weekday >= 0 && input.weekday <= 6))
    throw new DataError("VALIDATION", "Pick a day of the week.");
  if (!(await getLocation(input.locationId))) throw new DataError("VALIDATION", "Pick a location.");

  const fields = {
    location_id: input.locationId,
    kind: input.kind,
    weekday: input.kind === "weekly" ? input.weekday : null,
    date: input.kind === "date" ? input.date : null,
    start_time: input.startTime,
    end_time: input.endTime,
    active: input.active,
  };
  const row: RuleRow = input.id
    ? mustChange(await supabase().from("availability_rules").update(fields).eq("id", input.id).select())
    : must(await supabase().from("availability_rules").insert(fields).select().single());
  changed();
  return toRule(row);
}

export async function deleteAvailabilityRule(id: string): Promise<void> {
  mustChange(await supabase().from("availability_rules").delete().eq("id", id).select());
  changed();
}

/** Derrick's time off. Only Derrick can read these (others get an empty list). */
export async function getBlockedTimes(): Promise<BlockedTime[]> {
  const rows = must(await supabase().from("blocked_times").select("*").order("start_at"));
  return (rows as BlockRow[]).map(toBlock);
}

export async function saveBlockedTime(input: Omit<BlockedTime, "id"> & { id?: string }): Promise<BlockedTime> {
  if (!(Date.parse(input.end) > Date.parse(input.start)))
    throw new DataError("VALIDATION", "The block must end after it starts.");
  const fields = {
    location_id: input.locationId,
    start_at: input.start,
    end_at: input.end,
    reason: input.reason?.trim() || null,
  };
  const row: BlockRow = input.id
    ? mustChange(await supabase().from("blocked_times").update(fields).eq("id", input.id).select())
    : must(await supabase().from("blocked_times").insert(fields).select().single());
  changed();
  return toBlock(row);
}

export async function deleteBlockedTime(id: string): Promise<void> {
  mustChange(await supabase().from("blocked_times").delete().eq("id", id).select());
  changed();
}

export async function getSettings(): Promise<BookingSettings> {
  const row: SettingsRow = must(await supabase().from("booking_settings").select("*").eq("id", true).single());
  return toSettings(row);
}

export async function saveSettings(input: BookingSettings): Promise<BookingSettings> {
  const s = input;
  const ok =
    Number.isInteger(s.minNoticeHours) && s.minNoticeHours >= 0 && s.minNoticeHours <= 24 * 14 &&
    Number.isInteger(s.bufferMinutes) && s.bufferMinutes >= 0 && s.bufferMinutes <= 120 &&
    Number.isInteger(s.slotIntervalMinutes) && s.slotIntervalMinutes >= 5 && s.slotIntervalMinutes <= 120 &&
    Number.isInteger(s.maxAdvanceDays) && s.maxAdvanceDays >= 1 && s.maxAdvanceDays <= 365;
  if (!ok) throw new DataError("VALIDATION", "Check the booking settings: one of the values is out of range.");
  const row: SettingsRow = mustChange(
    await supabase()
      .from("booking_settings")
      .update({
        min_notice_hours: s.minNoticeHours,
        buffer_minutes: s.bufferMinutes,
        slot_interval_minutes: s.slotIntervalMinutes,
        max_advance_days: s.maxAdvanceDays,
      })
      .eq("id", true)
      .select(),
  );
  changed();
  return toSettings(row);
}

// ================================================================= slots

export type SlotRequest = {
  packageId: string;
  locationId: string;
  /** Defaults: today through the end of the booking window. */
  fromDate?: string;
  toDate?: string;
  /** For tests; defaults to the real current time. */
  now?: Date;
  ignoreBookingId?: string;
  /**
   * Session length to look for. Defaults to the package's. Booking from an
   * existing purchase passes the length that was bought.
   */
  durationMinutes?: number;
};

export async function getAvailableSlots(req: SlotRequest): Promise<Slot[]> {
  const now = req.now ?? new Date();
  const [pkg, loc, rules, settings] = await Promise.all([
    getPackage(req.packageId),
    getLocation(req.locationId),
    getAvailabilityRules(req.locationId),
    getSettings(),
  ]);
  if (!pkg || !loc || !loc.active) return [];

  const fromDate = req.fromDate ?? toLocalDate(now);
  const toDate = req.toDate ?? lastBookableDate(now, settings);
  // A day of margin each side, so the buffer around nearby sessions counts.
  const range = dayRange(addDays(fromDate, -1), addDays(toDate, 1));
  // Busy times only: start/end of other sessions and time off, no names.
  const busy = must(
    await supabase().rpc("get_busy_times", { p_from: range.from, p_to: range.to }),
  ) as { kind: "booking" | "block"; location_id: string | null; start_at: string; end_at: string }[];

  return computeSlots({
    locationId: loc.id,
    durationMinutes: req.durationMinutes ?? pkg.sessionMinutes,
    fromDate,
    toDate,
    now,
    rules,
    blocked: busy
      .filter((b) => b.kind === "block")
      .map((b, i) => ({ id: `block_${i}`, locationId: b.location_id, start: iso(b.start_at), end: iso(b.end_at) })),
    bookings: busy
      .filter((b) => b.kind === "booking")
      .map((b, i) => ({ id: `busy_${i}`, start: iso(b.start_at), end: iso(b.end_at), status: "confirmed" as const })),
    settings,
    ignoreBookingId: req.ignoreBookingId,
  });
}

// ============================================================ checkout

export type AthleteInput = { name: string; age: number; skillLevel: SkillLevel };

/** What the booking form sends when the customer clicks Pay (no price: the server looks it up). */
export type CheckoutInput = {
  packageId: string;
  locationId: string;
  /** Start of the first session (a Slot.start). */
  start: string;
  customer: { name: string; email: string; phone: string };
  athletes: AthleteInput[];
  notes?: string;
  /** The customer ticked "I agree to the booking policies" (see /policies). */
  agreedToPolicies: boolean;
  /** "Planning to bring anyone to train with you?" (optional): null = not answered. */
  bringingOthers?: boolean | null;
  /** How many and their names (only when bringingOthers is true). */
  bringingNote?: string;
};

// Checkout itself runs on the server: see lib/payments.ts and lib/server/checkout.ts.

/** A booking row with its athlete ids, as the database functions return it. */
type BookingJson = BookingRow & { athlete_ids: string[] };

// ============================================== account (credits, bookings)

/**
 * Book a session using one of a purchase's remaining credits (from /account).
 * The database checks that the signed-in person owns the purchase.
 */
export async function bookWithCredit(input: {
  customerId: string;
  purchaseId: string;
  locationId: string;
  start: string;
  notes?: string;
  /** The optional "bringing anyone?" answer for this session. */
  bringingOthers?: boolean | null;
  bringingNote?: string;
  now?: Date;
}): Promise<Booking> {
  const row = must(
    await supabase().rpc("book_with_credit", {
      p_purchase_id: input.purchaseId,
      p_location_id: input.locationId,
      p_start: input.start,
      p_notes: input.notes ?? null,
      p_bringing_others: input.bringingOthers ?? null,
      p_bringing_note: input.bringingOthers ? input.bringingNote?.trim() || null : null,
    }),
  ) as BookingJson;
  changed();
  return toBooking(row, row.athlete_ids);
}

/**
 * Cancel a session and return its credit. Customers can only cancel outside
 * the minimum-notice window; Derrick (admin) can cancel anytime. The
 * database decides who is who from the sign-in, not from `opts.by`.
 */
export async function cancelBooking(bookingId: string, opts: { by: "athlete" | "admin"; now?: Date }): Promise<void> {
  void opts;
  must(await supabase().rpc("cancel_booking", { p_booking_id: bookingId }));
  changed();
}

export type PurchaseSummary = {
  purchase: Purchase;
  package: Package | null;
  creditsTotal: number;
  creditsRemaining: number;
};

export type BookingDetail = {
  booking: Booking;
  package: Package | null;
  location: Location | null;
  customer: Customer | null;
  athletes: Athlete[];
  /** Sessions still unbooked on this booking's package (filled by getBooking). */
  creditsRemaining?: number;
  /** Payment status of the purchase this booking belongs to (admin calendar). */
  paymentStatus?: Purchase["status"];
  /** What was paid for the purchase (0 = a free assessment). */
  amountCents?: number;
  /** Sessions in the purchase, as bought. */
  purchaseSessions?: number;
  /** How many athletes actually came (admin calendar; Derrick's records only). */
  attended?: number | null;
};

export type AccountSummary = {
  customer: Customer;
  athletes: Athlete[];
  purchases: PurchaseSummary[];
  creditsRemaining: number;
  upcoming: BookingDetail[];
  past: BookingDetail[];
};

type BookingWithJoins = BookingRow & {
  booking_athletes: { athlete_id: string; athletes: AthleteRow | null }[];
  customers?: CustomerRow | null;
  purchases?: { status: Purchase["status"]; amount_cents: number } | null;
  session_attendance?: AttendanceEmbed;
};

/**
 * Everything the /account page shows. Returns null unless the visitor is
 * signed in with this email (or is Derrick): the database hides other
 * people's data.
 */
export async function getAccountByEmail(email: string, now = new Date()): Promise<AccountSummary | null> {
  const db = supabase();
  const cust = must(
    await db.from("customers").select("*").eq("email", email.trim().toLowerCase()).maybeSingle(),
  ) as CustomerRow | null;
  if (!cust) return null;
  const customer = toCustomer(cust);

  const [athleteRows, purchaseRows, creditRows, bookingRows, packages, locations] = await Promise.all([
    db.from("athletes").select("*").eq("customer_id", customer.id).order("created_at"),
    db
      .from("purchases")
      .select("*, purchase_athletes(athlete_id)")
      .eq("customer_id", customer.id)
      .in("status", ["paid", "pending"])
      .order("created_at", { ascending: false }),
    db.from("session_credits").select("*").eq("customer_id", customer.id),
    db
      .from("bookings")
      .select("*, booking_athletes(athlete_id, athletes(*))")
      .eq("customer_id", customer.id)
      .neq("status", "cancelled")
      .order("start_at"),
    getAllPackages(),
    getLocations({ includeInactive: true }),
  ]);

  const athletes = (must(athleteRows) as AthleteRow[]).map(toAthlete);
  const credits = must(creditRows) as CreditRow[];
  const locById = new Map(locations.map((l) => [l.id, l]));

  const details = (must(bookingRows) as BookingWithJoins[])
    .map(
      (r): BookingDetail => ({
        booking: toBooking(r, r.booking_athletes.map((a) => a.athlete_id)),
        package: packages.get(r.package_id) ?? null,
        location: locById.get(r.location_id) ?? null,
        customer,
        athletes: r.booking_athletes.flatMap((a) => (a.athletes ? [toAthlete(a.athletes)] : [])),
      }),
    )
    // A hold that ran out without payment is as good as cancelled.
    .filter((d) => !isExpiredHold(d.booking, now.getTime()));

  // Pending purchases are shown only while their slot is still held.
  const liveHolds = new Set(details.filter((d) => d.booking.status === "pending").map((d) => d.booking.purchaseId));
  const purchases: PurchaseSummary[] = (
    must(purchaseRows) as (PurchaseRow & { purchase_athletes: { athlete_id: string }[] })[]
  )
    .filter((r) => r.status === "paid" || liveHolds.has(r.id))
    .map((r) => {
    const mine = credits.filter((c) => c.purchase_id === r.id);
    return {
      purchase: toPurchase(r, r.purchase_athletes.map((a) => a.athlete_id)),
      package: packages.get(r.package_id) ?? null,
      creditsTotal: mine.length,
      creditsRemaining: mine.filter((c) => c.status === "available").length,
    };
  });

  const t = now.getTime();
  const upcoming = details.filter((d) => Date.parse(d.booking.end) > t);
  const past = details.filter((d) => Date.parse(d.booking.end) <= t).reverse();

  return {
    customer,
    athletes,
    purchases,
    creditsRemaining: purchases.reduce((n, p) => n + p.creditsRemaining, 0),
    upcoming,
    past,
  };
}

/** Bookings for the admin calendar, between two local dates (inclusive). Derrick only. */
export async function getBookings(range: {
  fromDate: string;
  toDate: string;
  includeCancelled?: boolean;
}): Promise<BookingDetail[]> {
  const { from, to } = dayRange(range.fromDate, range.toDate);
  let q = supabase()
    .from("bookings")
    .select("*, booking_athletes(athlete_id, athletes(*)), customers(*), purchases!bookings_purchase_id_fkey(status, amount_cents), session_attendance(attended)")
    .gte("start_at", from)
    .lt("start_at", to);
  if (!range.includeCancelled) q = q.neq("status", "cancelled");
  const [rows, packages, locations] = await Promise.all([
    q.order("start_at"),
    getAllPackages(),
    getLocations({ includeInactive: true }),
  ]);
  const locById = new Map(locations.map((l) => [l.id, l]));
  return (must(rows) as BookingWithJoins[])
    .map((r) => ({
      booking: toBooking(r, r.booking_athletes.map((a) => a.athlete_id)),
      package: packages.get(r.package_id) ?? null,
      location: locById.get(r.location_id) ?? null,
      customer: r.customers ? toCustomer(r.customers) : null,
      athletes: r.booking_athletes.flatMap((a) => (a.athletes ? [toAthlete(a.athletes)] : [])),
      paymentStatus: r.purchases?.status,
      amountCents: r.purchases?.amount_cents,
      attended: attendedOf(r.session_attendance),
    }))
    .filter((d) => range.includeCancelled || !isExpiredHold(d.booking));
}

export type PaymentRow = {
  purchase: Purchase;
  package: Package | null;
  customer: Customer | null;
  /** The first session booked with this purchase (null if it was released or lost). */
  firstSession: { start: string; end: string; status: Booking["status"]; holdExpiresAt?: string } | null;
  /** Paid, but the held time was gone when the payment arrived (sessions are all in the account). */
  slotLost: boolean;
};

/** Recent purchases with their payment status, newest first. Derrick only. */
export async function getRecentPurchases(limit = 50): Promise<PaymentRow[]> {
  const [rows, packages] = await Promise.all([
    supabase()
      .from("purchases")
      .select(
        "*, purchase_athletes(athlete_id), customers(*), bookings!bookings_purchase_id_fkey(start_at, end_at, status, hold_expires_at, credit_id, created_at)",
      )
      .order("created_at", { ascending: false })
      .limit(limit),
    getAllPackages(),
  ]);
  type Row = PurchaseRow & {
    purchase_athletes: { athlete_id: string }[];
    customers: CustomerRow | null;
    bookings: {
      start_at: string;
      end_at: string;
      status: Booking["status"];
      hold_expires_at: string | null;
      credit_id: string | null;
      created_at: string;
    }[];
  };
  return (must(rows) as Row[]).map((r) => {
    const first = [...r.bookings].sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
    const purchase = toPurchase(r, r.purchase_athletes.map((a) => a.athlete_id));
    const firstSession = first
      ? {
          start: iso(first.start_at),
          end: iso(first.end_at),
          status: first.status,
          holdExpiresAt: first.hold_expires_at ? iso(first.hold_expires_at) : undefined,
        }
      : null;
    // An unpaid hold whose time ran out shows as expired even before the cleanup runs.
    if (purchase.status === "pending" && firstSession && isExpiredHold(firstSession)) purchase.status = "expired";
    return {
      purchase,
      package: packages.get(r.package_id) ?? null,
      customer: r.customers ? toCustomer(r.customers) : null,
      firstSession,
      // A cancelled first booking that never got a session credit was never confirmed.
      slotLost: purchase.status === "paid" && (!first || (first.status === "cancelled" && first.credit_id === null)),
    };
  });
}

/**
 * One booking, for the confirmation page right after checkout. Works without
 * signing in: the booking id is a long random code only the buyer has.
 */
export async function getBooking(id: string): Promise<BookingDetail | null> {
  if (!id) return null;
  const res = must(await supabase().rpc("get_booking_confirmation", { p_booking_id: id })) as {
    booking: BookingJson;
    customer: CustomerRow;
    athletes: AthleteRow[];
    credits_remaining: number;
    purchase: { amount_cents: number; sessions: number; session_minutes: number } | null;
  } | null;
  if (!res) return null;
  const [packages, location] = await Promise.all([getAllPackages(), getLocation(res.booking.location_id)]);
  return {
    booking: toBooking(res.booking, res.booking.athlete_ids),
    package: packages.get(res.booking.package_id) ?? null,
    location,
    customer: toCustomer(res.customer),
    athletes: res.athletes.map(toAthlete),
    creditsRemaining: res.credits_remaining,
    amountCents: res.purchase?.amount_cents,
    purchaseSessions: res.purchase?.sessions,
  };
}

// ---------------------------------------------------------------- gym requests

type GymRequestRow = {
  id: string;
  name: string;
  email: string;
  phone: string;
  gym_name: string;
  gym_address: string;
  preferred_times: string | null;
  notes: string | null;
  status: GymRequest["status"];
  created_at: string;
};

const toGymRequest = (r: GymRequestRow): GymRequest => ({
  id: r.id,
  name: r.name,
  email: r.email,
  phone: r.phone,
  gymName: r.gym_name,
  gymAddress: r.gym_address,
  preferredTimes: r.preferred_times,
  notes: r.notes,
  status: r.status,
  createdAt: r.created_at,
});

/** Requests to train at other gyms, newest first. Only Derrick can read these. */
export async function getGymRequests(limit = 100): Promise<GymRequest[]> {
  const rows = must(
    await supabase().from("gym_requests").select("*").order("created_at", { ascending: false }).limit(limit),
  );
  return (rows as GymRequestRow[]).map(toGymRequest);
}

export async function setGymRequestStatus(id: string, status: GymRequest["status"]): Promise<void> {
  mustChange(await supabase().from("gym_requests").update({ status }).eq("id", id).select());
  changed();
}

export async function deleteGymRequest(id: string): Promise<void> {
  mustChange(await supabase().from("gym_requests").delete().eq("id", id).select());
  changed();
}

// ======================================================== manual sessions

type ManualSessionRow = {
  id: string;
  athlete_name: string;
  location_id: string | null;
  other_location: string | null;
  start_at: string;
  end_at: string;
  notes: string | null;
  created_at: string;
  session_attendance?: AttendanceEmbed;
};

const toManualSession = (r: ManualSessionRow): ManualSession => ({
  id: r.id,
  athleteName: r.athlete_name,
  locationId: r.location_id,
  otherLocation: r.other_location,
  start: iso(r.start_at),
  end: iso(r.end_at),
  notes: r.notes,
  attended: attendedOf(r.session_attendance),
  createdAt: r.created_at,
});

/** Sessions Derrick added himself, starting in these days (Boise time). Derrick only. */
export async function getManualSessions(range: { fromDate: string; toDate: string }): Promise<ManualSession[]> {
  const { from, to } = dayRange(range.fromDate, range.toDate);
  const rows = must(
    await supabase()
      .from("admin_sessions")
      .select("*, session_attendance(attended)")
      .gte("start_at", from)
      .lt("start_at", to)
      .order("start_at"),
  );
  return (rows as ManualSessionRow[]).map(toManualSession);
}

export type ManualSessionInput = {
  athleteName: string;
  locationId: string | null;
  otherLocation: string | null;
  start: string;
  end: string;
  notes?: string;
};

export async function addManualSession(input: ManualSessionInput): Promise<ManualSession> {
  const name = input.athleteName.trim();
  const other = input.otherLocation?.trim() || null;
  if (name.length < 1) throw new DataError("VALIDATION", "Enter the athlete's name.");
  if (!input.locationId && !other) throw new DataError("VALIDATION", "Choose a gym or type in where it is.");
  if (!(Date.parse(input.end) > Date.parse(input.start))) throw new DataError("VALIDATION", "The session must end after it starts.");
  const row: ManualSessionRow = must(
    await supabase()
      .from("admin_sessions")
      .insert({
        athlete_name: name,
        location_id: input.locationId,
        other_location: input.locationId ? null : other,
        start_at: input.start,
        end_at: input.end,
        notes: input.notes?.trim() || null,
      })
      .select()
      .single(),
  );
  changed();
  return toManualSession(row);
}

export async function deleteManualSession(id: string): Promise<void> {
  mustChange(await supabase().from("admin_sessions").delete().eq("id", id).select());
  changed();
}

// ============================================================ attendance

/**
 * Records how many athletes actually came to a session (Derrick's own
 * records; customers never see it). Pass null to clear it. For an online
 * booking give bookingId; for a session Derrick added, adminSessionId.
 * Derrick only: the database refuses anyone else.
 */
export async function setAttendance(
  session: { bookingId: string } | { adminSessionId: string },
  attended: number | null,
): Promise<void> {
  if (attended !== null && !(Number.isInteger(attended) && attended >= 0 && attended <= 50)) {
    throw new DataError("VALIDATION", "Enter a whole number from 0 to 50.");
  }
  const [column, id] = "bookingId" in session ? ["booking_id", session.bookingId] : ["admin_session_id", session.adminSessionId];
  const table = supabase().from("session_attendance");
  if (attended === null) {
    must(await table.delete().eq(column, id));
  } else {
    must(
      await table.upsert({ [column]: id, attended, updated_at: new Date().toISOString() }, { onConflict: column }).select(),
    );
  }
  changed();
}

/**
 * What else is on the calendar between start and end: online bookings,
 * sessions Derrick added, and time off. Used to warn before adding a session.
 */
export async function findCalendarConflicts(start: string, end: string): Promise<string[]> {
  const db = supabase();
  const [bookings, manual, blocks] = await Promise.all([
    db
      .from("bookings")
      .select("start_at, end_at, status, hold_expires_at, booking_athletes(athletes(name))")
      .neq("status", "cancelled")
      .lt("start_at", end)
      .gt("end_at", start),
    db.from("admin_sessions").select("athlete_name, start_at, end_at").lt("start_at", end).gt("end_at", start),
    db.from("blocked_times").select("reason, start_at, end_at").lt("start_at", end).gt("end_at", start),
  ]);
  const when = (s: string, e: string) => `${formatTime(s)}–${formatTime(e)}`;
  type B = { start_at: string; end_at: string; status: Booking["status"]; hold_expires_at: string | null; booking_athletes: { athletes: { name: string } | null }[] };
  const out: string[] = [];
  for (const b of must(bookings) as unknown as B[]) {
    if (b.status === "pending" && b.hold_expires_at && Date.parse(b.hold_expires_at) < Date.now()) continue;
    const names = b.booking_athletes.map((a) => a.athletes?.name).filter(Boolean).join(", ") || "an athlete";
    out.push(`Online booking: ${names}, ${when(b.start_at, b.end_at)}`);
  }
  for (const m of must(manual) as { athlete_name: string; start_at: string; end_at: string }[]) {
    out.push(`Session you added: ${m.athlete_name}, ${when(m.start_at, m.end_at)}`);
  }
  for (const t of must(blocks) as { reason: string | null; start_at: string; end_at: string }[]) {
    out.push(`Time off${t.reason ? ` (${t.reason})` : ""}`);
  }
  return out;
}
