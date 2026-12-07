import { beforeEach, describe, expect, it } from "vitest";
import { zonedTimeToUtc } from "@/lib/time";
import {
  bookWithCredit,
  cancelBooking,
  completeCheckout,
  DataError,
  getAccountByEmail,
  getAvailableSlots,
  getBookings,
  getLocations,
  getPackages,
  resetMockDb,
  saveAvailabilityRule,
  saveBlockedTime,
  saveLocation,
  saveSettings,
  setLocationActive,
  type CheckoutInput,
} from "./index";

// Sample schedule includes Prolab, Mondays 4–8 PM. "Now" is Tue Dec 1, noon.
const NOW = zonedTimeToUtc("2026-12-01", "12:00");
const MONDAY = "2026-12-07";

async function mondaySlots(packageId = "light") {
  return getAvailableSlots({ packageId, locationId: "prolab", fromDate: MONDAY, toDate: MONDAY, now: NOW });
}

function checkout(start: string, overrides: Partial<CheckoutInput> = {}): CheckoutInput {
  return {
    packageId: "light",
    locationId: "prolab",
    start,
    customer: { name: "Pat Parent", email: "Pat@Example.com", phone: "208-555-0100" },
    athletes: [{ name: "Sam", age: 12, skillLevel: "beginner" }],
    now: NOW,
    ...overrides,
  };
}

beforeEach(() => resetMockDb());

describe("catalog", () => {
  it("lists active packages in order", async () => {
    expect((await getPackages()).map((p) => p.id)).toEqual(["assessment", "light", "standard", "elite"]);
  });

  it("locations can be added, edited and deactivated", async () => {
    const loc = await saveLocation({ name: "New Gym", street: "1 Main St", city: "Nampa", state: "id", zip: "83651", active: true });
    expect(loc.state).toBe("ID");
    expect((await getLocations()).map((l) => l.id)).toContain(loc.id);

    await setLocationActive(loc.id, false);
    expect((await getLocations()).map((l) => l.id)).not.toContain(loc.id);
    expect((await getLocations({ includeInactive: true })).map((l) => l.id)).toContain(loc.id);
  });

  it("rejects a bad ZIP", async () => {
    await expect(
      saveLocation({ name: "X", street: "1 Main", city: "Boise", state: "ID", zip: "abc", active: true }),
    ).rejects.toBeInstanceOf(DataError);
  });
});

describe("admin changes drive the slots offered", () => {
  it("adding a weekly opening creates slots", async () => {
    const tue = "2026-12-08";
    const before = await getAvailableSlots({ packageId: "light", locationId: "prolab", fromDate: tue, toDate: tue, now: NOW });
    expect(before).toEqual([]);
    await saveAvailabilityRule({ kind: "weekly", locationId: "prolab", weekday: 2, startTime: "09:00", endTime: "11:00", active: true });
    const after = await getAvailableSlots({ packageId: "light", locationId: "prolab", fromDate: tue, toDate: tue, now: NOW });
    expect(after.length).toBe(3);
  });

  it("rejects end before start", async () => {
    await expect(
      saveAvailabilityRule({ kind: "weekly", locationId: "prolab", weekday: 2, startTime: "11:00", endTime: "09:00", active: true }),
    ).rejects.toThrow(/after start/);
  });

  it("blocking a day removes its slots", async () => {
    expect((await mondaySlots()).length).toBeGreaterThan(0);
    await saveBlockedTime({
      locationId: null,
      start: zonedTimeToUtc(MONDAY, "00:00").toISOString(),
      end: zonedTimeToUtc("2026-12-08", "00:00").toISOString(),
    });
    expect(await mondaySlots()).toEqual([]);
  });

  it("deactivated locations offer no slots", async () => {
    await setLocationActive("prolab", false);
    expect(await mondaySlots()).toEqual([]);
  });

  it("settings are validated", async () => {
    await expect(saveSettings({ minNoticeHours: -1, bufferMinutes: 15, slotIntervalMinutes: 30, maxAdvanceDays: 60 })).rejects.toThrow();
  });
});

describe("checkout", () => {
  it("creates customer, purchase, credits and the first booking", async () => {
    const [slot] = await mondaySlots();
    const result = await completeCheckout(checkout(slot.start));

    expect(result.customer.email).toBe("pat@example.com");
    expect(result.purchase.amountCents).toBe(180_00);
    expect(result.credits).toHaveLength(5);
    expect(result.booking.start).toBe(slot.start);
    expect(Date.parse(result.booking.end) - Date.parse(result.booking.start)).toBe(60 * 60_000);

    const account = await getAccountByEmail("PAT@example.com ", NOW);
    expect(account?.creditsRemaining).toBe(4);
    expect(account?.upcoming).toHaveLength(1);
  });

  it("the booked slot (and its buffer) disappears for everyone", async () => {
    const [slot] = await mondaySlots();
    await completeCheckout(checkout(slot.start));
    const after = await mondaySlots();
    expect(after.find((s) => s.start === slot.start)).toBeUndefined();
  });

  it("the same slot can't be sold twice", async () => {
    const [slot] = await mondaySlots();
    await completeCheckout(checkout(slot.start));
    await expect(
      completeCheckout(checkout(slot.start, { customer: { name: "Other", email: "o@example.com", phone: "1" } })),
    ).rejects.toMatchObject({ code: "SLOT_TAKEN" });
    // Nothing was half-saved for the second customer.
    expect(await getAccountByEmail("o@example.com", NOW)).toBeNull();
  });

  it("rejects a start time that isn't an offered slot", async () => {
    const offGrid = zonedTimeToUtc(MONDAY, "16:10").toISOString();
    await expect(completeCheckout(checkout(offGrid))).rejects.toMatchObject({ code: "SLOT_TAKEN" });
  });

  it("enforces athlete counts (Elite: up to 4)", async () => {
    const [slot] = await mondaySlots("elite");
    const five = Array.from({ length: 5 }, (_, i) => ({ name: `A${i}`, age: 14, skillLevel: "intermediate" as const }));
    await expect(completeCheckout(checkout(slot.start, { packageId: "elite", athletes: five }))).rejects.toMatchObject({
      code: "VALIDATION",
    });
    const four = five.slice(0, 4);
    const ok = await completeCheckout(checkout(slot.start, { packageId: "elite", athletes: four }));
    expect(ok.booking.athleteIds).toHaveLength(4);
    expect(ok.credits).toHaveLength(12);
  });

  it("Elite sessions block 75 minutes", async () => {
    const [slot] = await mondaySlots("elite");
    const { booking } = await completeCheckout(
      checkout(slot.start, { packageId: "elite", athletes: [{ name: "A", age: 15, skillLevel: "advanced" }] }),
    );
    expect(Date.parse(booking.end) - Date.parse(booking.start)).toBe(75 * 60_000);
  });
});

describe("credits", () => {
  it("booking with a credit uses one; cancelling gives it back", async () => {
    const slots = await mondaySlots();
    const { customer, purchase } = await completeCheckout(checkout(slots[0].start));

    const later = (await mondaySlots()).at(-1)!;
    const second = await bookWithCredit({
      customerId: customer.id,
      purchaseId: purchase.id,
      locationId: "prolab",
      start: later.start,
      now: NOW,
    });
    expect((await getAccountByEmail(customer.email, NOW))?.creditsRemaining).toBe(3);

    await cancelBooking(second.id, { by: "athlete", now: NOW });
    const account = await getAccountByEmail(customer.email, NOW);
    expect(account?.creditsRemaining).toBe(4);
    expect(account?.upcoming).toHaveLength(1);
    // The freed time is bookable again.
    expect((await mondaySlots()).some((s) => s.start === later.start)).toBe(true);
  });

  it("an Assessment has no credits left after the first booking", async () => {
    const [slot] = await mondaySlots("assessment");
    const { customer, purchase } = await completeCheckout(checkout(slot.start, { packageId: "assessment" }));
    const next = (await mondaySlots("assessment")).at(-1)!;
    await expect(
      bookWithCredit({ customerId: customer.id, purchaseId: purchase.id, locationId: "prolab", start: next.start, now: NOW }),
    ).rejects.toMatchObject({ code: "NO_CREDITS" });
  });

  it("athletes can't cancel inside the notice window; admin can", async () => {
    const [slot] = await mondaySlots();
    const { booking } = await completeCheckout(checkout(slot.start));
    const close = new Date(Date.parse(slot.start) - 2 * 3_600_000);
    await expect(cancelBooking(booking.id, { by: "athlete", now: close })).rejects.toMatchObject({ code: "TOO_LATE" });
    await cancelBooking(booking.id, { by: "admin", now: close });
    expect(await getBookings({ fromDate: MONDAY, toDate: MONDAY })).toHaveLength(0);
    expect(await getBookings({ fromDate: MONDAY, toDate: MONDAY, includeCancelled: true })).toHaveLength(1);
  });
});

describe("admin booking list", () => {
  it("returns bookings in range with athlete and location info", async () => {
    const [slot] = await mondaySlots();
    await completeCheckout(checkout(slot.start));
    const list = await getBookings({ fromDate: "2026-12-06", toDate: "2026-12-12" });
    expect(list).toHaveLength(1);
    expect(list[0].location?.name).toBe("Prolab Basketball Facility");
    expect(list[0].athletes[0].name).toBe("Sam");
    expect(list[0].customer?.phone).toBe("208-555-0100");
    expect(await getBookings({ fromDate: "2026-12-08", toDate: "2026-12-14" })).toHaveLength(0);
  });
});
