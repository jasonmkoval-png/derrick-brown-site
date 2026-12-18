import { describe, expect, it } from "vitest";
import { athletesLabel, isFree, minutesBetween, perSessionLabel, priceLabel } from "./format";

describe("prices", () => {
  it('shows a $0 price as "Free"', () => {
    expect(priceLabel(0)).toBe("Free");
    expect(priceLabel(20000)).toBe("$200");
    expect(isFree({ priceCents: 0 })).toBe(true);
    expect(isFree({ priceCents: 20000 })).toBe(false);
  });

  it("per-session prices of the new packages", () => {
    expect(perSessionLabel({ priceCents: 20000, sessions: 4 })).toBe("$50/ea");
    expect(perSessionLabel({ priceCents: 36000, sessions: 8 })).toBe("$45/ea");
    expect(perSessionLabel({ priceCents: 48000, sessions: 12 })).toBe("$40/ea");
    expect(perSessionLabel({ priceCents: 0, sessions: 1 })).toBeNull();
  });

  it("labels", () => {
    expect(athletesLabel({ athletesMax: 4 })).toBe("Up to 4 athletes");
    expect(minutesBetween("2027-01-04T23:00:00.000Z", "2027-01-05T00:00:00.000Z")).toBe(60);
  });
});
