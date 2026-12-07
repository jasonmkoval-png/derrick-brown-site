import { describe, expect, it } from "vitest";
import { getAvailableSlots, isSlotAvailable, openWindowsForDate, type SlotQuery } from "./availability";
import { toLocalTime, zonedTimeToUtc } from "./time";
import type { AvailabilityRule, BlockedTime, BookingSettings } from "./types";

// Monday 2026-12-07, Prolab open 4–8 PM. "Now" is the Tuesday before, at noon.
const MONDAY = "2026-12-07";
const NOW = zonedTimeToUtc("2026-12-01", "12:00");

const SETTINGS: BookingSettings = {
  minNoticeHours: 24,
  bufferMinutes: 15,
  slotIntervalMinutes: 30,
  maxAdvanceDays: 60,
};

const MON_PROLAB: AvailabilityRule = {
  id: "r1",
  kind: "weekly",
  locationId: "prolab",
  weekday: 1,
  startTime: "16:00",
  endTime: "20:00",
  active: true,
};

function query(overrides: Partial<SlotQuery> = {}): SlotQuery {
  return {
    locationId: "prolab",
    durationMinutes: 60,
    fromDate: MONDAY,
    toDate: MONDAY,
    now: NOW,
    rules: [MON_PROLAB],
    blocked: [],
    bookings: [],
    settings: SETTINGS,
    ...overrides,
  };
}

/** Local start times ("HH:MM") of the slots, for readable assertions. */
const times = (q: SlotQuery) => getAvailableSlots(q).map((s) => toLocalTime(new Date(s.start)));

const at = (date: string, time: string) => zonedTimeToUtc(date, time).toISOString();

function booking(start: string, end: string, status: "confirmed" | "cancelled" = "confirmed", id = "b1") {
  return { id, start: at(MONDAY, start), end: at(MONDAY, end), status };
}

describe("session length", () => {
  it("60-min sessions fill a 4–8 PM opening on a 30-min grid", () => {
    expect(times(query())).toEqual(["16:00", "16:30", "17:00", "17:30", "18:00", "18:30", "19:00"]);
  });

  it("75-min sessions must finish by 8 PM", () => {
    expect(times(query({ durationMinutes: 75 }))).toEqual(["16:00", "16:30", "17:00", "17:30", "18:00", "18:30"]);
  });

  it("45-min sessions", () => {
    expect(times(query({ durationMinutes: 45 })).at(-1)).toBe("19:00");
  });

  it("slot end = start + duration, in UTC", () => {
    const [first] = getAvailableSlots(query({ durationMinutes: 75 }));
    expect(first.start).toBe("2026-12-07T23:00:00.000Z");
    expect(first.end).toBe("2026-12-08T00:15:00.000Z");
    expect(first.date).toBe(MONDAY);
  });

  it("no slots when the session is longer than the opening", () => {
    const short: AvailabilityRule = { ...MON_PROLAB, startTime: "16:00", endTime: "16:45" };
    expect(times(query({ rules: [short] }))).toEqual([]);
  });
});

describe("which openings apply", () => {
  it("only the requested location", () => {
    expect(times(query({ locationId: "west-boise-ymca" }))).toEqual([]);
  });

  it("only the matching weekday", () => {
    expect(times(query({ fromDate: "2026-12-08", toDate: "2026-12-08" }))).toEqual([]);
  });

  it("inactive rules are ignored", () => {
    expect(times(query({ rules: [{ ...MON_PROLAB, active: false }] }))).toEqual([]);
  });

  it("one-off date openings add slots", () => {
    const tuesday: AvailabilityRule = {
      id: "r2",
      kind: "date",
      locationId: "prolab",
      date: "2026-12-08",
      startTime: "10:00",
      endTime: "12:00",
      active: true,
    };
    expect(times(query({ rules: [MON_PROLAB, tuesday], fromDate: "2026-12-08", toDate: "2026-12-08" }))).toEqual([
      "10:00",
      "10:30",
      "11:00",
    ]);
  });

  it("overlapping openings merge instead of duplicating slots", () => {
    const a: AvailabilityRule = { ...MON_PROLAB, id: "a", startTime: "16:00", endTime: "18:00" };
    const b: AvailabilityRule = { ...MON_PROLAB, id: "b", startTime: "17:00", endTime: "20:00" };
    expect(openWindowsForDate([a, b], "prolab", MONDAY)).toEqual([{ start: 960, end: 1200 }]);
    expect(times(query({ rules: [a, b] }))).toEqual(times(query()));
  });

  it("separate openings on one day stay separate", () => {
    const am: AvailabilityRule = { ...MON_PROLAB, id: "am", startTime: "09:00", endTime: "10:00" };
    const pm: AvailabilityRule = { ...MON_PROLAB, id: "pm", startTime: "18:00", endTime: "19:00" };
    expect(times(query({ rules: [am, pm] }))).toEqual(["09:00", "18:00"]);
  });

  it("spans several weeks", () => {
    const slots = getAvailableSlots(query({ fromDate: "2026-12-01", toDate: "2026-12-21" }));
    expect(new Set(slots.map((s) => s.date))).toEqual(new Set(["2026-12-07", "2026-12-14", "2026-12-21"]));
  });
});

describe("existing bookings and buffer", () => {
  it("a booking 5–6 PM blocks overlapping slots plus a 15-min buffer on both sides", () => {
    // Busy window becomes 4:45–6:15.
    expect(times(query({ bookings: [booking("17:00", "18:00")] }))).toEqual(["18:30", "19:00"]);
  });

  it("with no buffer, back-to-back sessions are allowed", () => {
    const q = query({ bookings: [booking("17:00", "18:00")], settings: { ...SETTINGS, bufferMinutes: 0 } });
    expect(times(q)).toEqual(["16:00", "18:00", "18:30", "19:00"]);
  });

  it("bookings at a different gym still block (Derrick can't be in two places)", () => {
    // Bookings have no location filter in the conflict check.
    expect(times(query({ bookings: [booking("16:00", "19:00")] }))).toEqual([]);
  });

  it("cancelled bookings free their time", () => {
    expect(times(query({ bookings: [booking("17:00", "18:00", "cancelled")] }))).toEqual(times(query()));
  });

  it("ignoreBookingId lets a session be rescheduled into its own time", () => {
    expect(times(query({ bookings: [booking("17:00", "18:00")], ignoreBookingId: "b1" }))).toEqual(times(query()));
  });
});

describe("blocked time", () => {
  const dayBlock = (locationId: string | null): BlockedTime => ({
    id: "x",
    locationId,
    start: at(MONDAY, "00:00"),
    end: at("2026-12-08", "00:00"),
    reason: "Tournament",
  });

  it("an all-locations block removes the whole day", () => {
    expect(times(query({ blocked: [dayBlock(null)] }))).toEqual([]);
  });

  it("a block at another gym doesn't affect this one", () => {
    expect(times(query({ blocked: [dayBlock("west-boise-ymca")] }))).toEqual(times(query()));
  });

  it("a partial block removes only overlapping slots", () => {
    const partial: BlockedTime = { id: "p", locationId: "prolab", start: at(MONDAY, "18:00"), end: at(MONDAY, "19:00") };
    expect(times(query({ blocked: [partial] }))).toEqual(["16:00", "16:30", "17:00", "19:00"]);
  });
});

describe("booking window", () => {
  it("respects minimum notice", () => {
    // 24h before Monday 5:10 PM -> earliest start is 5:10 PM.
    const now = zonedTimeToUtc("2026-12-06", "17:10");
    expect(times(query({ now }))).toEqual(["17:30", "18:00", "18:30", "19:00"]);
  });

  it("never offers past dates even if asked", () => {
    const now = zonedTimeToUtc("2026-12-10", "12:00");
    expect(times(query({ now, fromDate: "2026-12-01", toDate: "2026-12-09" }))).toEqual([]);
  });

  it("stops at maxAdvanceDays", () => {
    const q = query({ settings: { ...SETTINGS, maxAdvanceDays: 5 } }); // Dec 1 + 5 = Dec 6
    expect(times(q)).toEqual([]);
    expect(times(query({ settings: { ...SETTINGS, maxAdvanceDays: 6 } }))).toHaveLength(7);
  });
});

describe("daylight saving time", () => {
  it("summer slots use MDT (UTC-6)", () => {
    const now = zonedTimeToUtc("2026-07-01", "12:00");
    const [first] = getAvailableSlots(query({ now, fromDate: "2026-07-06", toDate: "2026-07-06" }));
    expect(first.start).toBe("2026-07-06T22:00:00.000Z");
  });

  it("spring-forward day skips non-existent times without duplicates", () => {
    const sunday: AvailabilityRule = { ...MON_PROLAB, weekday: 0, startTime: "01:00", endTime: "04:00" };
    const now = zonedTimeToUtc("2026-03-01", "12:00");
    const q = query({ rules: [sunday], now, fromDate: "2026-03-08", toDate: "2026-03-08" });
    const slots = getAvailableSlots(q);
    expect(slots.map((s) => toLocalTime(new Date(s.start)))).toEqual(["01:00", "01:30", "03:00"]);
    // 1:00 AM MST + 60 min is 3:00 AM MDT: real elapsed time stays 60 minutes.
    for (const s of slots) expect(Date.parse(s.end) - Date.parse(s.start)).toBe(60 * 60_000);
  });

  it("a week across the fall-back change keeps 4 PM at 4 PM", () => {
    const now = zonedTimeToUtc("2026-10-20", "12:00");
    const slots = getAvailableSlots(query({ now, fromDate: "2026-10-26", toDate: "2026-11-02" }));
    const firsts = [...new Set(slots.map((s) => s.date))].map((d) => slots.find((s) => s.date === d)!);
    expect(firsts.map((s) => [s.date, s.start])).toEqual([
      ["2026-10-26", "2026-10-26T22:00:00.000Z"], // MDT
      ["2026-11-02", "2026-11-02T23:00:00.000Z"], // MST
    ]);
  });
});

describe("isSlotAvailable", () => {
  it("true for an offered slot, false once booked or off-grid", () => {
    const base = query();
    expect(isSlotAvailable(base, at(MONDAY, "17:00"))).toBe(true);
    expect(isSlotAvailable(base, at(MONDAY, "17:10"))).toBe(false);
    expect(isSlotAvailable({ ...base, bookings: [booking("17:00", "18:00")] }, at(MONDAY, "17:00"))).toBe(false);
  });
});
