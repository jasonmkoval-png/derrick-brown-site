import { describe, expect, it } from "vitest";
import {
  addDays,
  formatClock,
  formatTime,
  isValidDate,
  minutesToTime,
  startOfWeek,
  timeToMinutes,
  toLocalDate,
  toLocalTime,
  weekdayOf,
  zonedTimeToUtc,
} from "./time";

describe("zonedTimeToUtc (America/Boise)", () => {
  it("winter (MST, UTC-7)", () => {
    expect(zonedTimeToUtc("2026-12-07", "16:00").toISOString()).toBe("2026-12-07T23:00:00.000Z");
  });

  it("summer (MDT, UTC-6)", () => {
    expect(zonedTimeToUtc("2026-07-06", "16:00").toISOString()).toBe("2026-07-06T22:00:00.000Z");
  });

  it("evening time lands on the next UTC day", () => {
    expect(zonedTimeToUtc("2026-12-07", "19:30").toISOString()).toBe("2026-12-08T02:30:00.000Z");
  });

  it("spring-forward day (Mar 8 2026): before, inside and after the skipped hour", () => {
    expect(zonedTimeToUtc("2026-03-08", "01:30").toISOString()).toBe("2026-03-08T08:30:00.000Z");
    // 2:30 AM doesn't exist; it moves forward to 3:30 AM MDT.
    expect(zonedTimeToUtc("2026-03-08", "02:30").toISOString()).toBe("2026-03-08T09:30:00.000Z");
    expect(zonedTimeToUtc("2026-03-08", "03:00").toISOString()).toBe("2026-03-08T09:00:00.000Z");
    expect(zonedTimeToUtc("2026-03-08", "16:00").toISOString()).toBe("2026-03-08T22:00:00.000Z");
  });

  it("fall-back day (Nov 1 2026): ambiguous 1:30 AM resolves to the earlier one", () => {
    expect(zonedTimeToUtc("2026-11-01", "01:30").toISOString()).toBe("2026-11-01T07:30:00.000Z");
    expect(zonedTimeToUtc("2026-11-01", "16:00").toISOString()).toBe("2026-11-01T23:00:00.000Z");
  });

  it("round-trips through toLocalDate / toLocalTime", () => {
    const t = zonedTimeToUtc("2026-12-31", "23:45");
    expect(toLocalDate(t)).toBe("2026-12-31");
    expect(toLocalTime(t)).toBe("23:45");
  });
});

describe("local date helpers", () => {
  it("toLocalDate uses Boise's date, not UTC's", () => {
    // 05:00 UTC on Dec 8 is still the evening of Dec 7 in Boise.
    expect(toLocalDate(new Date("2026-12-08T05:00:00Z"))).toBe("2026-12-07");
  });

  it("addDays crosses months, years and leap days", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("weekdayOf", () => {
    expect(weekdayOf("2026-12-07")).toBe(1); // Monday
    expect(weekdayOf("2026-12-06")).toBe(0); // Sunday
  });

  it("time strings", () => {
    expect(timeToMinutes("16:30")).toBe(990);
    expect(timeToMinutes("24:00")).toBe(1440);
    expect(minutesToTime(990)).toBe("16:30");
    expect(() => timeToMinutes("4pm")).toThrow();
    expect(() => timeToMinutes("16:75")).toThrow();
  });

  it("isValidDate", () => {
    expect(isValidDate("2026-02-28")).toBe(true);
    expect(isValidDate("2026-02-30")).toBe(false);
    expect(isValidDate("12/07/2026")).toBe(false);
  });

  it("formats in Boise time regardless of the machine's zone", () => {
    expect(formatTime("2026-12-07T23:00:00.000Z")).toBe("4:00 PM");
  });
});


describe("admin helpers", () => {
  it("formatClock", () => {
    expect(formatClock("16:00")).toBe("4:00 PM");
    expect(formatClock("00:30")).toBe("12:30 AM");
    expect(formatClock("12:00")).toBe("12:00 PM");
    expect(formatClock("24:00")).toBe("12:00 AM");
  });
  it("startOfWeek is the Sunday before", () => {
    expect(startOfWeek("2026-12-09")).toBe("2026-12-06");
    expect(startOfWeek("2026-12-06")).toBe("2026-12-06");
    expect(startOfWeek("2027-01-01")).toBe("2026-12-27");
  });
});
