import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Stand-ins: no real database or Stripe account is touched.
vi.mock("server-only", () => ({}));
const packagePrice = vi.fn();
const startCheckout = vi.fn();
const bookFreeAssessment = vi.fn();
const signedInEmail = vi.fn();
vi.mock("@/lib/server/checkout", async () => {
  const real = await vi.importActual<typeof import("@/lib/server/checkout")>("@/lib/server/checkout");
  return { parseCheckoutInput: real.parseCheckoutInput, packagePrice, startCheckout, bookFreeAssessment, signedInEmail };
});
const takeLimit = vi.fn();
const openHolds = vi.fn();
vi.mock("@/lib/server/rate-limit", async () => {
  const real = await vi.importActual<typeof import("@/lib/server/rate-limit")>("@/lib/server/rate-limit");
  return { LIMITS: real.LIMITS, clientIp: real.clientIp, takeLimit, openHolds };
});
vi.mock("@/lib/server/supabase-admin", () => ({ supabaseAdmin: () => ({}) }));

const { POST } = await import("./route");

const body = (over: Record<string, unknown> = {}) => ({
  packageId: "assessment",
  locationId: "prolab",
  start: "2027-01-04T23:00:00.000Z",
  customer: { name: "Pat Parent", email: "pat@example.com", phone: "(208) 555-0100" },
  athletes: [{ name: "Sam", age: 12, skillLevel: "beginner" }],
  notes: "",
  agreedToPolicies: true,
  ...over,
});

const post = (b: unknown) =>
  POST(
    new NextRequest("http://localhost/api/checkout", {
      method: "POST",
      body: JSON.stringify(b),
      headers: { "content-type": "application/json", "x-real-ip": "203.0.113.7" },
    }),
  );

beforeEach(() => {
  packagePrice.mockReset();
  startCheckout.mockReset().mockResolvedValue({ status: "redirect", url: "https://checkout.stripe.com/c/pay/cs_test_1" });
  bookFreeAssessment.mockReset().mockResolvedValue({ status: "booked", bookingId: "b_free" });
  signedInEmail.mockReset().mockResolvedValue(null);
  takeLimit.mockReset().mockResolvedValue(true);
  openHolds.mockReset().mockResolvedValue(0);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("POST /api/checkout: free assessment", () => {
  it("books it with no Stripe step", async () => {
    packagePrice.mockResolvedValue(0);
    const res = await post(body());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "booked", bookingId: "b_free" });
    expect(bookFreeAssessment).toHaveBeenCalledOnce();
    expect(startCheckout).not.toHaveBeenCalled();
  });

  it("still needs the policies accepted", async () => {
    packagePrice.mockResolvedValue(0);
    const res = await post(body({ agreedToPolicies: false }));
    expect(res.status).toBe(400);
    expect(bookFreeAssessment).not.toHaveBeenCalled();
  });

  it("is rate limited per internet connection", async () => {
    packagePrice.mockResolvedValue(0);
    takeLimit.mockImplementation(async (kind: string) => kind !== "free-ip");
    const res = await post(body());
    expect(res.status).toBe(429);
    expect((await res.json()).code).toBe("RATE_LIMITED");
    expect(takeLimit).toHaveBeenCalledWith("free-ip", "203.0.113.7", { limit: 3, windowSeconds: 86400 });
    expect(bookFreeAssessment).not.toHaveBeenCalled();
  });

  it("answers 409 with a friendly message when they've already had one", async () => {
    packagePrice.mockResolvedValue(0);
    bookFreeAssessment.mockResolvedValue({
      status: "error",
      code: "ALREADY_USED",
      message: "You've already had your free Assessment & Evaluation (one per client).",
    });
    const res = await post(body());
    expect(res.status).toBe(409);
    expect((await res.json()).code).toBe("ALREADY_USED");
  });
});

describe("POST /api/checkout: paid packages", () => {
  it("go to Stripe exactly as before", async () => {
    packagePrice.mockResolvedValue(20000);
    const res = await post(body({ packageId: "light" }));
    expect(res.status).toBe(200);
    expect((await res.json()).status).toBe("redirect");
    expect(startCheckout).toHaveBeenCalledOnce();
    expect(bookFreeAssessment).not.toHaveBeenCalled();
    expect(takeLimit).toHaveBeenCalledWith("checkout-ip", "203.0.113.7", expect.anything());
  });

  it("send no price from the browser: a price in the request is ignored", async () => {
    packagePrice.mockResolvedValue(48000);
    await post(body({ packageId: "elite", priceCents: 1, amount: 1 }));
    const input = startCheckout.mock.calls[0][0];
    expect(input).not.toHaveProperty("priceCents");
    expect(input).not.toHaveProperty("amount");
  });

  it('pass on the optional "bringing anyone?" answer', async () => {
    packagePrice.mockResolvedValue(36000);
    await post(body({ packageId: "standard", bringingOthers: true, bringingNote: " 2 teammates: Jake and Mia " }));
    expect(startCheckout.mock.calls[0][0]).toMatchObject({ bringingOthers: true, bringingNote: "2 teammates: Jake and Mia" });
  });

  it('treat a missing "bringing anyone?" answer as not answered, and drop a note after "no"', async () => {
    packagePrice.mockResolvedValue(36000);
    await post(body({ packageId: "standard" }));
    expect(startCheckout.mock.calls[0][0]).toMatchObject({ bringingOthers: null, bringingNote: "" });
    await post(body({ packageId: "standard", bringingOthers: false, bringingNote: "ignored" }));
    expect(startCheckout.mock.calls[1][0]).toMatchObject({ bringingOthers: false, bringingNote: "" });
  });

  it('refuse a "bringing anyone?" answer that is not yes/no, or a note over 300 characters', async () => {
    packagePrice.mockResolvedValue(36000);
    expect((await post(body({ packageId: "standard", bringingOthers: "maybe" }))).status).toBe(400);
    expect((await post(body({ packageId: "standard", bringingOthers: true, bringingNote: "x".repeat(301) }))).status).toBe(400);
    expect(startCheckout).not.toHaveBeenCalled();
  });

  it("keep the limit on unpaid checkouts holding slots", async () => {
    packagePrice.mockResolvedValue(20000);
    openHolds.mockResolvedValue(2);
    const res = await post(body({ packageId: "light" }));
    expect(res.status).toBe(429);
    expect(startCheckout).not.toHaveBeenCalled();
  });
});

it("refuses a package that doesn't exist", async () => {
  packagePrice.mockResolvedValue(null);
  const res = await post(body({ packageId: "platinum" }));
  expect(res.status).toBe(400);
  expect(startCheckout).not.toHaveBeenCalled();
  expect(bookFreeAssessment).not.toHaveBeenCalled();
});
