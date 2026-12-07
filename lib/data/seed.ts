import { LOCATIONS } from "@/data/locations";
import type { AvailabilityRule, BookingSettings } from "@/lib/types";
import type { MockDb } from "./store";

/**
 * Starting data for the mock database.
 *
 * TODO: Derrick sets his real schedule in /admin. These weekly openings are
 * SAMPLE values so the booking calendar has something to show.
 */
export const SAMPLE_RULES: AvailabilityRule[] = [
  { id: "rule_prolab_mon", kind: "weekly", locationId: "prolab", weekday: 1, startTime: "16:00", endTime: "20:00", active: true },
  { id: "rule_prolab_wed", kind: "weekly", locationId: "prolab", weekday: 3, startTime: "16:00", endTime: "20:00", active: true },
  { id: "rule_smymca_tue", kind: "weekly", locationId: "south-meridian-ymca", weekday: 2, startTime: "16:00", endTime: "19:00", active: true },
  { id: "rule_smymca_thu", kind: "weekly", locationId: "south-meridian-ymca", weekday: 4, startTime: "16:00", endTime: "19:00", active: true },
  { id: "rule_wbymca_sat", kind: "weekly", locationId: "west-boise-ymca", weekday: 6, startTime: "09:00", endTime: "13:00", active: true },
];

export const DEFAULT_SETTINGS: BookingSettings = {
  minNoticeHours: 24,
  bufferMinutes: 15,
  slotIntervalMinutes: 30,
  maxAdvanceDays: 60,
};

export function createSeed(): MockDb {
  return {
    version: 1,
    locations: LOCATIONS.map((l) => ({ ...l })),
    rules: SAMPLE_RULES.map((r) => ({ ...r })),
    blocked: [],
    settings: { ...DEFAULT_SETTINGS },
    customers: [],
    athletes: [],
    purchases: [],
    credits: [],
    bookings: [],
  };
}
