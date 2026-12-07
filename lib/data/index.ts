/**
 * DATA ACCESS — the only module the UI uses to read or change data.
 *
 * Right now every function works on mock data (lib/data/store.ts, saved in
 * the browser's localStorage). Every function is async and returns plain
 * objects, exactly like a database call would.
 *
 * TODO: Supabase — replace the body of each function with a Supabase query
 * (tables in supabase/schema.sql). Function names, inputs and outputs stay
 * the same, so pages and components don't change.
 */
import { PACKAGES } from "@/data/packages";
import { getAvailableSlots as computeSlots, isSlotAvailable, lastBookableDate } from "@/lib/availability";
import { newId } from "@/lib/id";
import { addDays, isValidDate, timeToMinutes, toLocalDate } from "@/lib/time";
import type {
  Athlete,
  AvailabilityRule,
  BlockedTime,
  Booking,
  BookingSettings,
  Customer,
  Location,
  Package,
  Purchase,
  SessionCredit,
  SkillLevel,
  Slot,
} from "@/lib/types";
import { load, update, type MockDb } from "./store";

export { CHANGE_EVENT, STORAGE_KEY, resetMockDb } from "./store";

/** Error with a message that is safe to show to the visitor. */
export class DataError extends Error {
  constructor(
    public code: "NOT_FOUND" | "VALIDATION" | "SLOT_TAKEN" | "NO_CREDITS" | "TOO_LATE",
    message: string,
  ) {
    super(message);
    this.name = "DataError";
  }
}

const byOrder = <T extends { sortOrder: number }>(a: T, b: T) => a.sortOrder - b.sortOrder;

// =============================================================== catalog

export async function getPackages(): Promise<Package[]> {
  return PACKAGES.filter((p) => p.active).sort(byOrder);
}

export async function getPackage(id: string): Promise<Package | null> {
  return PACKAGES.find((p) => p.id === id && p.active) ?? null;
}

export async function getLocations(opts: { includeInactive?: boolean } = {}): Promise<Location[]> {
  return load()
    .locations.filter((l) => opts.includeInactive || l.active)
    .sort(byOrder);
}

export async function getLocation(id: string): Promise<Location | null> {
  return load().locations.find((l) => l.id === id) ?? null;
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

  return update((db) => {
    const existing = input.id ? db.locations.find((l) => l.id === input.id) : undefined;
    if (existing) {
      Object.assign(existing, { name, street, city, state, zip, active: input.active });
      return { ...existing };
    }
    const loc: Location = {
      id: newId("loc"),
      name,
      street,
      city,
      state,
      zip,
      active: input.active,
      sortOrder: Math.max(0, ...db.locations.map((l) => l.sortOrder)) + 1,
    };
    db.locations.push(loc);
    return { ...loc };
  });
}

export async function setLocationActive(id: string, active: boolean): Promise<void> {
  update((db) => {
    const loc = db.locations.find((l) => l.id === id);
    if (!loc) throw new DataError("NOT_FOUND", "Location not found.");
    loc.active = active;
  });
}

// ========================================================== availability

export async function getAvailabilityRules(locationId?: string): Promise<AvailabilityRule[]> {
  return load().rules.filter((r) => !locationId || r.locationId === locationId);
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

  return update((db) => {
    if (!db.locations.some((l) => l.id === input.locationId))
      throw new DataError("VALIDATION", "Pick a location.");
    const rule = { ...input, id: input.id ?? newId("rule") } as AvailabilityRule;
    const i = db.rules.findIndex((r) => r.id === rule.id);
    if (i >= 0) db.rules[i] = rule;
    else db.rules.push(rule);
    return { ...rule };
  });
}

export async function deleteAvailabilityRule(id: string): Promise<void> {
  update((db) => {
    db.rules = db.rules.filter((r) => r.id !== id);
  });
}

export async function getBlockedTimes(): Promise<BlockedTime[]> {
  return [...load().blocked].sort((a, b) => a.start.localeCompare(b.start));
}

export async function saveBlockedTime(input: Omit<BlockedTime, "id"> & { id?: string }): Promise<BlockedTime> {
  if (!(Date.parse(input.end) > Date.parse(input.start)))
    throw new DataError("VALIDATION", "The block must end after it starts.");
  return update((db) => {
    const block: BlockedTime = { ...input, id: input.id ?? newId("block") };
    const i = db.blocked.findIndex((b) => b.id === block.id);
    if (i >= 0) db.blocked[i] = block;
    else db.blocked.push(block);
    return { ...block };
  });
}

export async function deleteBlockedTime(id: string): Promise<void> {
  update((db) => {
    db.blocked = db.blocked.filter((b) => b.id !== id);
  });
}

export async function getSettings(): Promise<BookingSettings> {
  return { ...load().settings };
}

export async function saveSettings(input: BookingSettings): Promise<BookingSettings> {
  const s = input;
  const ok =
    Number.isInteger(s.minNoticeHours) && s.minNoticeHours >= 0 && s.minNoticeHours <= 24 * 14 &&
    Number.isInteger(s.bufferMinutes) && s.bufferMinutes >= 0 && s.bufferMinutes <= 120 &&
    Number.isInteger(s.slotIntervalMinutes) && s.slotIntervalMinutes >= 5 && s.slotIntervalMinutes <= 120 &&
    Number.isInteger(s.maxAdvanceDays) && s.maxAdvanceDays >= 1 && s.maxAdvanceDays <= 365;
  if (!ok) throw new DataError("VALIDATION", "Check the booking settings: one of the values is out of range.");
  return update((db) => {
    db.settings = { ...s };
    return { ...s };
  });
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
};

export async function getAvailableSlots(req: SlotRequest): Promise<Slot[]> {
  const db = load();
  const pkg = PACKAGES.find((p) => p.id === req.packageId);
  const loc = db.locations.find((l) => l.id === req.locationId);
  if (!pkg || !loc || !loc.active) return [];
  const now = req.now ?? new Date();
  return computeSlots({
    locationId: loc.id,
    durationMinutes: pkg.sessionMinutes,
    fromDate: req.fromDate ?? toLocalDate(now),
    toDate: req.toDate ?? lastBookableDate(now, db.settings),
    now,
    rules: db.rules,
    blocked: db.blocked,
    bookings: db.bookings,
    settings: db.settings,
    ignoreBookingId: req.ignoreBookingId,
  });
}

function assertSlotFree(db: MockDb, pkg: Package, locationId: string, start: string, now: Date) {
  const loc = db.locations.find((l) => l.id === locationId);
  if (!loc || !loc.active) throw new DataError("VALIDATION", "That location is not available.");
  const free = isSlotAvailable(
    {
      locationId,
      durationMinutes: pkg.sessionMinutes,
      now,
      rules: db.rules,
      blocked: db.blocked,
      bookings: db.bookings,
      settings: db.settings,
    },
    start,
  );
  if (!free) {
    throw new DataError("SLOT_TAKEN", "Sorry, that time was just taken or is no longer available. Please pick another time.");
  }
}

// ============================================================ checkout

export type AthleteInput = { name: string; age: number; skillLevel: SkillLevel };

export type CheckoutInput = {
  packageId: string;
  locationId: string;
  /** Start of the first session (a Slot.start). */
  start: string;
  customer: { name: string; email: string; phone: string };
  athletes: AthleteInput[];
  notes?: string;
  /** TODO: Stripe Checkout — the paid Stripe session id, once connected. */
  stripeCheckoutSessionId?: string;
  now?: Date;
};

export type CheckoutResult = {
  customer: Customer;
  athletes: Athlete[];
  purchase: Purchase;
  credits: SessionCredit[];
  booking: Booking;
};

/**
 * Records a paid purchase and books its first session, all-or-nothing.
 * Call only after payment succeeds.
 * TODO: Supabase — do this in one database transaction (an RPC function),
 * triggered by the Stripe webhook, so two people can't take the same slot.
 */
export async function completeCheckout(input: CheckoutInput): Promise<CheckoutResult> {
  const pkg = PACKAGES.find((p) => p.id === input.packageId && p.active);
  if (!pkg) throw new DataError("NOT_FOUND", "That package is no longer available.");
  if (input.athletes.length < pkg.athletesMin || input.athletes.length > pkg.athletesMax)
    throw new DataError("VALIDATION", `The ${pkg.name} is for ${pkg.athletesMin}–${pkg.athletesMax} athletes.`);
  const now = input.now ?? new Date();

  return update((db) => {
    assertSlotFree(db, pkg, input.locationId, input.start, now);

    const created = now.toISOString();
    const email = input.customer.email.trim().toLowerCase();
    let customer = db.customers.find((c) => c.email === email);
    if (customer) {
      customer.name = input.customer.name.trim();
      customer.phone = input.customer.phone.trim();
    } else {
      customer = { id: newId("cus"), name: input.customer.name.trim(), email, phone: input.customer.phone.trim(), createdAt: created };
      db.customers.push(customer);
    }

    const athletes: Athlete[] = input.athletes.map((a) => {
      const name = a.name.trim();
      const existing = db.athletes.find(
        (x) => x.customerId === customer!.id && x.name.toLowerCase() === name.toLowerCase(),
      );
      if (existing) {
        existing.age = a.age;
        existing.skillLevel = a.skillLevel;
        return existing;
      }
      const athlete: Athlete = { id: newId("ath"), customerId: customer!.id, name, age: a.age, skillLevel: a.skillLevel, createdAt: created };
      db.athletes.push(athlete);
      return athlete;
    });
    const athleteIds = athletes.map((a) => a.id);

    const purchase: Purchase = {
      id: newId("pur"),
      customerId: customer.id,
      packageId: pkg.id,
      athleteIds,
      amountCents: pkg.priceCents,
      status: "paid",
      stripeCheckoutSessionId: input.stripeCheckoutSessionId,
      createdAt: created,
    };
    db.purchases.push(purchase);

    const credits: SessionCredit[] = Array.from({ length: pkg.sessions }, () => ({
      id: newId("cr"),
      purchaseId: purchase.id,
      customerId: customer!.id,
      packageId: pkg.id,
      status: "available" as const,
      bookingId: null,
    }));
    db.credits.push(...credits);

    const booking = makeBooking(db, pkg, purchase, credits[0], input.locationId, input.start, athleteIds, input.notes, created);
    return structuredClone({ customer, athletes, purchase, credits, booking });
  });
}

function makeBooking(
  db: MockDb,
  pkg: Package,
  purchase: Purchase,
  credit: SessionCredit,
  locationId: string,
  start: string,
  athleteIds: string[],
  notes: string | undefined,
  createdAt: string,
): Booking {
  const booking: Booking = {
    id: newId("bk"),
    customerId: purchase.customerId,
    purchaseId: purchase.id,
    creditId: credit.id,
    packageId: pkg.id,
    locationId,
    athleteIds,
    start,
    end: new Date(Date.parse(start) + pkg.sessionMinutes * 60_000).toISOString(),
    status: "confirmed",
    notes: notes?.trim() || undefined,
    createdAt,
  };
  db.bookings.push(booking);
  credit.status = "booked";
  credit.bookingId = booking.id;
  return booking;
}

// ============================================== account (credits, bookings)

/** Book a session using one of a purchase's remaining credits (from /account). */
export async function bookWithCredit(input: {
  customerId: string;
  purchaseId: string;
  locationId: string;
  start: string;
  notes?: string;
  now?: Date;
}): Promise<Booking> {
  const now = input.now ?? new Date();
  return update((db) => {
    const purchase = db.purchases.find((p) => p.id === input.purchaseId && p.customerId === input.customerId);
    if (!purchase || purchase.status !== "paid") throw new DataError("NOT_FOUND", "Purchase not found.");
    const pkg = PACKAGES.find((p) => p.id === purchase.packageId);
    if (!pkg) throw new DataError("NOT_FOUND", "Package not found.");
    const credit = db.credits.find((c) => c.purchaseId === purchase.id && c.status === "available");
    if (!credit) throw new DataError("NO_CREDITS", "There are no sessions left on this package.");
    assertSlotFree(db, pkg, input.locationId, input.start, now);
    return structuredClone(
      makeBooking(db, pkg, purchase, credit, input.locationId, input.start, purchase.athleteIds, input.notes, now.toISOString()),
    );
  });
}

/**
 * Cancel a session and return its credit. Athletes can only cancel outside
 * the minimum-notice window; Derrick (admin) can cancel anytime.
 */
export async function cancelBooking(bookingId: string, opts: { by: "athlete" | "admin"; now?: Date }): Promise<void> {
  const now = opts.now ?? new Date();
  update((db) => {
    const booking = db.bookings.find((b) => b.id === bookingId);
    if (!booking || booking.status !== "confirmed") throw new DataError("NOT_FOUND", "Booking not found.");
    const cutoff = Date.parse(booking.start) - db.settings.minNoticeHours * 3_600_000;
    if (opts.by === "athlete" && now.getTime() > cutoff) {
      throw new DataError(
        "TOO_LATE",
        `Sessions can be cancelled up to ${db.settings.minNoticeHours} hours before they start. Please contact Derrick.`,
      );
    }
    booking.status = "cancelled";
    const credit = db.credits.find((c) => c.id === booking.creditId);
    if (credit) {
      credit.status = "available";
      credit.bookingId = null;
    }
  });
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
};

export type AccountSummary = {
  customer: Customer;
  athletes: Athlete[];
  purchases: PurchaseSummary[];
  creditsRemaining: number;
  upcoming: BookingDetail[];
  past: BookingDetail[];
};

function detail(db: MockDb, b: Booking): BookingDetail {
  return {
    booking: b,
    package: PACKAGES.find((p) => p.id === b.packageId) ?? null,
    location: db.locations.find((l) => l.id === b.locationId) ?? null,
    customer: db.customers.find((c) => c.id === b.customerId) ?? null,
    athletes: db.athletes.filter((a) => b.athleteIds.includes(a.id)),
  };
}

/**
 * Everything the /account page shows.
 * TODO: Supabase — use the signed-in user (Supabase Auth) instead of an
 * email lookup. This mock "sign in" is NOT secure.
 */
export async function getAccountByEmail(email: string, now = new Date()): Promise<AccountSummary | null> {
  const db = load();
  const customer = db.customers.find((c) => c.email === email.trim().toLowerCase());
  if (!customer) return null;

  const purchases = db.purchases
    .filter((p) => p.customerId === customer.id && p.status === "paid")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((purchase) => {
      const credits = db.credits.filter((c) => c.purchaseId === purchase.id);
      return {
        purchase,
        package: PACKAGES.find((p) => p.id === purchase.packageId) ?? null,
        creditsTotal: credits.length,
        creditsRemaining: credits.filter((c) => c.status === "available").length,
      };
    });

  const mine = db.bookings.filter((b) => b.customerId === customer.id && b.status !== "cancelled");
  const t = now.getTime();
  const upcoming = mine.filter((b) => Date.parse(b.end) > t).sort((a, b) => a.start.localeCompare(b.start));
  const past = mine.filter((b) => Date.parse(b.end) <= t).sort((a, b) => b.start.localeCompare(a.start));

  return structuredClone({
    customer,
    athletes: db.athletes.filter((a) => a.customerId === customer.id),
    purchases,
    creditsRemaining: purchases.reduce((n, p) => n + p.creditsRemaining, 0),
    upcoming: upcoming.map((b) => detail(db, b)),
    past: past.map((b) => detail(db, b)),
  });
}

/** Bookings for the admin calendar, between two local dates (inclusive). */
export async function getBookings(range: {
  fromDate: string;
  toDate: string;
  includeCancelled?: boolean;
}): Promise<BookingDetail[]> {
  const db = load();
  const endExclusive = addDays(range.toDate, 1);
  return structuredClone(
    db.bookings
      .filter((b) => range.includeCancelled || b.status !== "cancelled")
      .filter((b) => {
        const d = toLocalDate(new Date(b.start));
        return d >= range.fromDate && d < endExclusive;
      })
      .sort((a, b) => a.start.localeCompare(b.start))
      .map((b) => detail(db, b)),
  );
}

export async function getBooking(id: string): Promise<BookingDetail | null> {
  const db = load();
  const b = db.bookings.find((x) => x.id === id);
  return b ? structuredClone(detail(db, b)) : null;
}
