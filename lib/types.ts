/**
 * Shared data types. Each one is shaped like a Supabase table row
 * (see supabase/schema.sql); lib/data/ converts between the two.
 *
 * Conventions:
 * - Money is whole cents (18000 = $180) to avoid rounding errors.
 * - Instants (a precise moment) are ISO 8601 strings in UTC: "2026-12-08T23:00:00.000Z".
 * - Local calendar dates are "YYYY-MM-DD" and wall-clock times are "HH:MM"
 *   (24-hour), both in America/Boise time (see lib/time.ts).
 */

// ---------------------------------------------------------------- catalog

export type Package = {
  id: string; // stable slug, used in URLs: /book?package=light
  name: string;
  description: string;
  /** Minimum and maximum athletes per session. */
  athletesMin: number;
  athletesMax: number;
  sessions: number;
  sessionMinutes: number;
  priceCents: number;
  /** Optional ribbon on the card, e.g. "Recommended". */
  badge?: string;
  /** Visually emphasised card. */
  highlight?: boolean;
  /** Short line under the description, e.g. "Best starting point for new athletes". */
  note?: string;
  /** Small tag next to the per-session price, e.g. "Best value". */
  valueTag?: string;
  active: boolean;
  sortOrder: number;
};

export type Location = {
  id: string;
  name: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  active: boolean;
  sortOrder: number;
};

// ----------------------------------------------------------- availability

/** 0 = Sunday … 6 = Saturday (same as JavaScript's Date.getDay()). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

type AvailabilityRuleBase = {
  id: string;
  locationId: string;
  /** Local wall-clock times, "HH:MM", start < end, same day. */
  startTime: string;
  endTime: string;
  active: boolean;
};

/**
 * When Derrick is open for bookings.
 * - weekly: repeats every week, e.g. Mondays 16:00–20:00 at Prolab.
 * - date:   a one-off opening on a single calendar date.
 */
export type AvailabilityRule =
  | (AvailabilityRuleBase & { kind: "weekly"; weekday: Weekday })
  | (AvailabilityRuleBase & { kind: "date"; date: string });

/** Time Derrick is unavailable (vacation, tournament). Overrides openings. */
export type BlockedTime = {
  id: string;
  /** null = blocked at every location. */
  locationId: string | null;
  start: string; // ISO instant
  end: string; // ISO instant
  reason?: string;
};

export type BookingSettings = {
  /** Earliest a session can be booked, in hours from now. */
  minNoticeHours: number;
  /** Gap kept free before and after every session (also covers travel between gyms). */
  bufferMinutes: number;
  /** Start times are offered on this grid, e.g. every 30 min from the opening start. */
  slotIntervalMinutes: number;
  /** How far ahead athletes can book, in days. */
  maxAdvanceDays: number;
};

/** One bookable time offered to an athlete. */
export type Slot = {
  locationId: string;
  start: string; // ISO instant
  end: string; // ISO instant
  /** Local date of the start, "YYYY-MM-DD" (for grouping by day). */
  date: string;
};

// ------------------------------------------------------ people & bookings

export type SkillLevel = "beginner" | "intermediate" | "advanced";

/** The paying adult (parent/guardian, or the athlete if an adult). */
export type Customer = {
  id: string;
  name: string;
  email: string;
  phone: string;
  createdAt: string;
};

export type Athlete = {
  id: string;
  customerId: string;
  name: string;
  age: number;
  skillLevel: SkillLevel;
  createdAt: string;
};

/** pending = waiting for Stripe; expired = never paid (slot released). */
export type PurchaseStatus = "pending" | "paid" | "expired" | "refunded";

/** A package bought by a customer. */
export type Purchase = {
  id: string;
  customerId: string;
  packageId: string;
  /** Athletes this package is for (paid packages: up to 4). */
  athleteIds: string[];
  /** 0 = a free assessment. */
  amountCents: number;
  /** Sessions and session length as bought (a later package change doesn't affect them). */
  sessions: number;
  sessionMinutes: number;
  status: PurchaseStatus;
  /** Stripe Checkout Session id (cs_…). */
  stripeCheckoutSessionId?: string;
  createdAt: string;
};

export type CreditStatus = "available" | "booked" | "used";

/** One session's worth of a purchase. A 4-session package creates 4 credits. */
export type SessionCredit = {
  id: string;
  purchaseId: string;
  customerId: string;
  packageId: string;
  status: CreditStatus;
  bookingId: string | null;
};

/** pending = slot held while the customer pays on Stripe. */
export type BookingStatus = "pending" | "confirmed" | "cancelled" | "completed";

export type Booking = {
  id: string;
  customerId: string;
  purchaseId: string;
  /** Null until paid (a pending booking has no session credit yet). */
  creditId: string | null;
  packageId: string;
  locationId: string;
  athleteIds: string[];
  start: string; // ISO instant
  end: string; // ISO instant
  status: BookingStatus;
  /** While pending: when the hold on this time runs out (ISO instant). */
  holdExpiresAt?: string;
  notes?: string;
  /** "Planning to bring anyone to train with you?": true / false, or null if not answered. */
  bringingOthers: boolean | null;
  /** How many and their names (only when bringingOthers is true). */
  bringingNote?: string;
  createdAt: string;
};

/** A pending booking whose hold ran out no longer counts (the slot is free). */
export function isExpiredHold(b: Pick<Booking, "status" | "holdExpiresAt">, now = Date.now()): boolean {
  return b.status === "pending" && !!b.holdExpiresAt && Date.parse(b.holdExpiresAt) <= now;
}

/** A visitor asking to train at a gym that isn't on the site (/request-gym). */
export type GymRequest = {
  id: string;
  name: string;
  email: string;
  phone: string;
  gymName: string;
  gymAddress: string;
  preferredTimes: string | null;
  notes: string | null;
  /** new = not answered yet; handled = Derrick has dealt with it. */
  status: "new" | "handled";
  createdAt: string;
};

/**
 * A session Derrick added himself from the admin Calendar (e.g. a client who
 * texted him). No payment or package. Blocks that time for online booking.
 */
export type ManualSession = {
  id: string;
  athleteName: string;
  /** A gym from the site, or null when otherLocation is used. */
  locationId: string | null;
  /** Another place, typed in (not added to the site's gyms). */
  otherLocation: string | null;
  start: string;
  end: string;
  notes: string | null;
  /** How many athletes actually came (Derrick's records), or null if not entered. */
  attended: number | null;
  createdAt: string;
};
