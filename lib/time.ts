/**
 * Time zone helpers. Every schedule time on this site is America/Boise
 * (Mountain Time, with daylight saving). Visitors in other time zones still
 * see Boise times, because that's where the gym is.
 *
 * Uses the built-in Intl API, so no extra library is needed.
 */

export const TIME_ZONE = "America/Boise";

const MINUTE = 60_000;

const partsFormatters = new Map<string, Intl.DateTimeFormat>();
function partsFormatter(tz: string) {
  let f = partsFormatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      weekday: "short",
    });
    partsFormatters.set(tz, f);
  }
  return f;
}

const WEEKDAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export type ZonedParts = {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number; // 0 = Sunday
};

/** The wall-clock reading in `tz` at the given instant. */
export function zonedParts(instant: Date, tz = TIME_ZONE): ZonedParts {
  const out: Record<string, string> = {};
  for (const p of partsFormatter(tz).formatToParts(instant)) out[p.type] = p.value;
  return {
    year: +out.year,
    month: +out.month,
    day: +out.day,
    hour: +out.hour % 24,
    minute: +out.minute,
    second: +out.second,
    weekday: WEEKDAYS[out.weekday],
  };
}

/** Offset of `tz` from UTC at that instant, in ms (Boise: -7h or -6h). */
function offsetMs(instant: Date, tz: string): number {
  const p = zonedParts(instant, tz);
  const asIfUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asIfUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/**
 * The instant when the clock in `tz` reads `date` + `time`.
 * Example: ("2026-12-08", "16:00") -> 2026-12-08T23:00:00Z (MST, UTC-7).
 * On the spring-forward day a time inside the skipped hour moves forward;
 * on the fall-back day an ambiguous time resolves to the earlier one.
 */
export function zonedTimeToUtc(date: string, time: string, tz = TIME_ZONE): Date {
  const [y, m, d] = parseDate(date);
  const minutes = timeToMinutes(time);
  const guess = Date.UTC(y, m - 1, d, 0, minutes);
  const first = offsetMs(new Date(guess), tz);
  let result = guess - first;
  const second = offsetMs(new Date(result), tz);
  if (second !== first) {
    // Crossed a DST change: prefer the offset valid at the result,
    // unless that lands on a different wall-clock time (skipped hour).
    const alt = guess - second;
    result = offsetMs(new Date(alt), tz) === second ? alt : result;
  }
  return new Date(result);
}

/** Local calendar date "YYYY-MM-DD" of an instant in `tz`. */
export function toLocalDate(instant: Date, tz = TIME_ZONE): string {
  const p = zonedParts(instant, tz);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** Local wall-clock time "HH:MM" of an instant in `tz`. */
export function toLocalTime(instant: Date, tz = TIME_ZONE): string {
  const p = zonedParts(instant, tz);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

/** "2026-12-08" + 3 -> "2026-12-11". Pure calendar math, no time zones involved. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = parseDate(date);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** Day of week of a calendar date, 0 = Sunday. */
export function weekdayOf(date: string): number {
  const [y, m, d] = parseDate(date);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** "16:30" -> 990 */
export function timeToMinutes(time: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time);
  if (!match) throw new Error(`Invalid time "${time}", expected HH:MM`);
  const h = +match[1];
  const m = +match[2];
  if (h > 24 || m > 59 || (h === 24 && m > 0)) throw new Error(`Invalid time "${time}"`);
  return h * 60 + m;
}

/** 990 -> "16:30" */
export function minutesToTime(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export function addMinutes(instant: Date, minutes: number): Date {
  return new Date(instant.getTime() + minutes * MINUTE);
}

export function isValidDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const [y, m, d] = parseDate(date);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

function parseDate(date: string): [number, number, number] {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) throw new Error(`Invalid date "${date}", expected YYYY-MM-DD`);
  return [+match[1], +match[2], +match[3]];
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

// ------------------------------------------------------------- display

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(key: string, opts: Intl.DateTimeFormatOptions) {
  let f = fmtCache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, ...opts });
    fmtCache.set(key, f);
  }
  return f;
}

/** "4:30 PM" */
export function formatTime(instant: Date | string): string {
  return fmt("time", { hour: "numeric", minute: "2-digit" }).format(new Date(instant));
}

/** "Tue, Dec 8" */
export function formatShortDate(instant: Date | string): string {
  return fmt("short", { weekday: "short", month: "short", day: "numeric" }).format(new Date(instant));
}

/** "Tuesday, December 8, 2026" */
export function formatLongDate(instant: Date | string): string {
  return fmt("long", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(
    new Date(instant),
  );
}

/** "4:30 – 5:45 PM MST" style range for a session. */
export function formatTimeRange(start: Date | string, end: Date | string): string {
  const tz = fmt("tz", { timeZoneName: "short", hour: "numeric" })
    .formatToParts(new Date(start))
    .find((p) => p.type === "timeZoneName")?.value;
  return `${formatTime(start)} – ${formatTime(end)}${tz ? ` ${tz}` : ""}`;
}

/** Calendar date "YYYY-MM-DD" -> "Tue, Dec 8" (noon avoids any DST edge). */
export function formatDateString(date: string, style: "short" | "long" = "short"): string {
  const noon = zonedTimeToUtc(date, "12:00");
  return style === "long" ? formatLongDate(noon) : formatShortDate(noon);
}

/** "16:00" -> "4:00 PM" (a wall-clock time, no time zone involved). */
export function formatClock(time: string): string {
  const m = timeToMinutes(time);
  const h = Math.floor(m / 60) % 24;
  const min = m % 60;
  const suffix = h < 12 ? "AM" : "PM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(min).padStart(2, "0")} ${suffix}`;
}

/** Sunday on or before the given date. */
export function startOfWeek(date: string): string {
  return addDays(date, -weekdayOf(date));
}

export const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
