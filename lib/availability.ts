/**
 * Open-slot generator: the single place that decides which session times
 * an athlete may book.
 *
 *   open slots = (weekly openings + one-off openings)
 *                − blocked time
 *                − existing bookings (padded by the buffer, at ANY gym,
 *                  since Derrick can only be in one place)
 *                − anything sooner than the minimum notice
 *                − anything beyond the booking window
 *
 * All rule times are America/Boise wall-clock times (see lib/time.ts).
 * Pure functions only: no storage, no clock. `now` is passed in, which keeps
 * this easy to test and identical on server and browser.
 */

import type { AvailabilityRule, BlockedTime, Booking, BookingSettings, Slot } from "./types";
import {
  addDays,
  addMinutes,
  minutesToTime,
  timeToMinutes,
  toLocalDate,
  toLocalTime,
  weekdayOf,
  zonedTimeToUtc,
  TIME_ZONE,
} from "./time";

export type SlotQuery = {
  locationId: string;
  /** Length of the session being booked (from the package). */
  durationMinutes: number;
  /** First and last local dates to search, inclusive, "YYYY-MM-DD". */
  fromDate: string;
  toDate: string;
  now: Date;
  rules: AvailabilityRule[];
  blocked: BlockedTime[];
  bookings: Pick<Booking, "start" | "end" | "status" | "id">[];
  settings: BookingSettings;
  /** Ignore this booking when checking conflicts (used when rescheduling). */
  ignoreBookingId?: string;
  timeZone?: string;
};

type Window = { start: number; end: number }; // minutes after local midnight

/** Opening windows for one location on one local date, overlaps merged. */
export function openWindowsForDate(
  rules: AvailabilityRule[],
  locationId: string,
  date: string,
): Window[] {
  const weekday = weekdayOf(date);
  const windows = rules
    .filter(
      (r) =>
        r.active &&
        r.locationId === locationId &&
        (r.kind === "weekly" ? r.weekday === weekday : r.date === date),
    )
    .map((r) => ({ start: timeToMinutes(r.startTime), end: timeToMinutes(r.endTime) }))
    .filter((w) => w.end > w.start)
    .sort((a, b) => a.start - b.start);

  const merged: Window[] = [];
  for (const w of windows) {
    const last = merged[merged.length - 1];
    if (last && w.start <= last.end) last.end = Math.max(last.end, w.end);
    else merged.push({ ...w });
  }
  return merged;
}

/** True when [aStart, aEnd) and [bStart, bEnd) share any time. Touching ends don't overlap. */
export function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/** Last bookable local date given the booking window. */
export function lastBookableDate(now: Date, settings: BookingSettings, tz = TIME_ZONE): string {
  return addDays(toLocalDate(now, tz), settings.maxAdvanceDays);
}

export function getAvailableSlots(q: SlotQuery): Slot[] {
  const tz = q.timeZone ?? TIME_ZONE;
  const { settings } = q;
  const duration = q.durationMinutes;
  const interval = Math.max(5, settings.slotIntervalMinutes);
  const bufferMs = settings.bufferMinutes * 60_000;
  const earliest = q.now.getTime() + settings.minNoticeHours * 3_600_000;

  const today = toLocalDate(q.now, tz);
  const lastDate = lastBookableDate(q.now, settings, tz);
  const from = q.fromDate < today ? today : q.fromDate;
  const to = q.toDate > lastDate ? lastDate : q.toDate;

  // Blocks that apply to this location (or to every location).
  const blocks = q.blocked
    .filter((b) => b.locationId === null || b.locationId === q.locationId)
    .map((b) => ({ start: Date.parse(b.start), end: Date.parse(b.end) }));

  // Existing sessions anywhere, padded by the buffer on both sides.
  const busy = q.bookings
    .filter((b) => b.status !== "cancelled" && b.id !== q.ignoreBookingId)
    .map((b) => ({ start: Date.parse(b.start) - bufferMs, end: Date.parse(b.end) + bufferMs }));

  const slots: Slot[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    for (const w of openWindowsForDate(q.rules, q.locationId, date)) {
      for (let m = w.start; m + duration <= w.end; m += interval) {
        const clock = minutesToTime(m);
        const start = zonedTimeToUtc(date, clock, tz);
        const end = addMinutes(start, duration);
        const s = start.getTime();
        const e = end.getTime();

        if (s < earliest) continue;
        // On the spring-forward day, times in the skipped hour don't exist
        // (2:30 AM would become 3:30 AM): skip them instead of duplicating.
        if (toLocalTime(start, tz) !== clock) continue;
        if (blocks.some((b) => overlaps(s, e, b.start, b.end))) continue;
        if (busy.some((b) => overlaps(s, e, b.start, b.end))) continue;

        slots.push({ locationId: q.locationId, start: start.toISOString(), end: end.toISOString(), date });
      }
    }
  }
  return slots;
}

/** Is this exact slot still bookable? Used right before saving a booking. */
export function isSlotAvailable(q: Omit<SlotQuery, "fromDate" | "toDate">, start: string): boolean {
  const date = toLocalDate(new Date(start), q.timeZone ?? TIME_ZONE);
  return getAvailableSlots({ ...q, fromDate: date, toDate: date }).some((s) => s.start === start);
}

/** Group slots by local date, keeping order. */
export function groupSlotsByDate(slots: Slot[]): Map<string, Slot[]> {
  const out = new Map<string, Slot[]>();
  for (const s of slots) {
    const list = out.get(s.date);
    if (list) list.push(s);
    else out.set(s.date, [s]);
  }
  return out;
}
