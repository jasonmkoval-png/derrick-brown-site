import { describe, expect, it } from "vitest";
import { buildIcs, escapeIcsText } from "./ics";

describe("buildIcs", () => {
  const ics = buildIcs({
    uid: "bk_123@coachderrick",
    start: "2026-12-07T23:00:00.000Z",
    end: "2026-12-08T00:00:00.000Z",
    title: "Training with Coach Derrick",
    location: "Prolab Basketball Facility, 2007 S Saturn Way #1102, Boise, ID 83709",
    description: "Light Package; session 1 of 5.\nBring water.",
    stamp: new Date("2026-12-01T19:00:00.000Z"),
  });

  it("writes UTC start/end times", () => {
    expect(ics).toContain("DTSTART:20261207T230000Z");
    expect(ics).toContain("DTEND:20261208T000000Z");
    expect(ics).toContain("DTSTAMP:20261201T190000Z");
  });

  it("uses CRLF line endings and wraps the event", () => {
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("BEGIN:VEVENT\r\n");
  });

  it("escapes special characters", () => {
    expect(escapeIcsText("a,b;c\\d\ne")).toBe("a\\,b\\;c\\\\d\\ne");
  });

  it("folds long lines to 75 bytes", () => {
    for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    // Unfolding restores the location.
    expect(ics.replace(/\r\n /g, "")).toContain("LOCATION:Prolab Basketball Facility\\, 2007 S Saturn Way #1102\\, Boise\\, ID 83709");
  });
});
