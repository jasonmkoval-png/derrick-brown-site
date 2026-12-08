import Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Stand-ins: no real database or Stripe account is touched.
vi.mock("server-only", () => ({}));
const confirmCheckout = vi.fn();
const releaseCheckout = vi.fn();
vi.mock("@/lib/server/checkout", () => ({ confirmCheckout, releaseCheckout }));

const SECRET = "whsec_unit_test_secret";
process.env.STRIPE_SECRET_KEY = "sk_test_unit_test_not_a_real_key";
process.env.STRIPE_WEBHOOK_SECRET = SECRET;

const { POST } = await import("./route");
const signer = new Stripe("sk_test_unit_test_not_a_real_key");

function stripeEvent(type: string, session: Record<string, unknown>) {
  return JSON.stringify({
    id: "evt_test",
    object: "event",
    type,
    data: { object: { id: "cs_test_1", object: "checkout.session", metadata: { purchase_id: "pur_1" }, ...session } },
  });
}

function send(payload: string, signature?: string) {
  const headers = new Headers({ "content-type": "application/json" });
  if (signature !== undefined) headers.set("stripe-signature", signature);
  return POST(new Request("http://localhost/api/stripe/webhook", { method: "POST", body: payload, headers }));
}

const signed = (payload: string, secret = SECRET) =>
  send(payload, signer.webhooks.generateTestHeaderString({ payload, secret }));

beforeEach(() => {
  confirmCheckout.mockReset().mockResolvedValue({ result: "confirmed", purchase_id: "pur_1", booking_id: "b_1", booking_status: "confirmed" });
  releaseCheckout.mockReset().mockResolvedValue(true);
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("Stripe webhook", () => {
  it("refuses a message with no signature", async () => {
    const res = await send(stripeEvent("checkout.session.completed", { payment_status: "paid" }));
    expect(res.status).toBe(400);
    expect(confirmCheckout).not.toHaveBeenCalled();
  });

  it("refuses a message signed with the wrong secret (a fake 'paid')", async () => {
    const res = await signed(stripeEvent("checkout.session.completed", { payment_status: "paid" }), "whsec_wrong");
    expect(res.status).toBe(400);
    expect(confirmCheckout).not.toHaveBeenCalled();
  });

  it("refuses a message changed after signing", async () => {
    const payload = stripeEvent("checkout.session.completed", { payment_status: "unpaid" });
    const header = signer.webhooks.generateTestHeaderString({ payload, secret: SECRET });
    const res = await send(payload.replace('"unpaid"', '"paid"'), header);
    expect(res.status).toBe(400);
    expect(confirmCheckout).not.toHaveBeenCalled();
  });

  it("confirms a paid checkout", async () => {
    const res = await signed(stripeEvent("checkout.session.completed", { payment_status: "paid" }));
    expect(res.status).toBe(200);
    expect(confirmCheckout).toHaveBeenCalledWith("pur_1", "cs_test_1");
  });

  it("falls back to client_reference_id", async () => {
    await signed(stripeEvent("checkout.session.completed", { payment_status: "paid", metadata: {}, client_reference_id: "pur_2" }));
    expect(confirmCheckout).toHaveBeenCalledWith("pur_2", "cs_test_1");
  });

  it("waits when the payment is still processing, then confirms on async success", async () => {
    await signed(stripeEvent("checkout.session.completed", { payment_status: "unpaid" }));
    expect(confirmCheckout).not.toHaveBeenCalled();
    await signed(stripeEvent("checkout.session.async_payment_succeeded", { payment_status: "paid" }));
    expect(confirmCheckout).toHaveBeenCalledWith("pur_1", "cs_test_1");
  });

  it("releases the slot when the checkout expires", async () => {
    const res = await signed(stripeEvent("checkout.session.expired", { payment_status: "unpaid" }));
    expect(res.status).toBe(200);
    expect(releaseCheckout).toHaveBeenCalledWith("pur_1");
    expect(confirmCheckout).not.toHaveBeenCalled();
  });

  it("releases the slot when a delayed payment fails", async () => {
    await signed(stripeEvent("checkout.session.async_payment_failed", { payment_status: "unpaid" }));
    expect(releaseCheckout).toHaveBeenCalledWith("pur_1");
  });

  it("answers 500 when the database fails, so Stripe retries", async () => {
    confirmCheckout.mockRejectedValueOnce(new Error("db down"));
    const res = await signed(stripeEvent("checkout.session.completed", { payment_status: "paid" }));
    expect(res.status).toBe(500);
  });

  it("ignores other events", async () => {
    const res = await signed(stripeEvent("customer.created", {}));
    expect(res.status).toBe(200);
    expect(confirmCheckout).not.toHaveBeenCalled();
    expect(releaseCheckout).not.toHaveBeenCalled();
  });
});
