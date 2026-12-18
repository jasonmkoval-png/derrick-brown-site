import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CheckoutInput } from "@/lib/data";

// Stand-ins: no real database, Stripe account or email is touched.
vi.mock("server-only", () => ({}));

const rpc = vi.fn();
const tableResult = { data: null as unknown, error: null as unknown };
// Every query-builder call returns the builder; awaiting it (or .single()) gives tableResult.
const builder: Record<string, unknown> = {};
for (const m of ["select", "eq", "update"]) builder[m] = vi.fn(() => builder);
builder.single = vi.fn(async () => tableResult);
builder.maybeSingle = vi.fn(async () => tableResult);
builder.then = (resolve: (v: unknown) => unknown) => resolve(tableResult);
vi.mock("./supabase-admin", () => ({ supabaseAdmin: () => ({ rpc, from: () => builder }) }));

const createSession = vi.fn();
vi.mock("./stripe", () => ({
  stripe: () => ({ checkout: { sessions: { create: createSession, expire: vi.fn(), retrieve: vi.fn() } } }),
}));

const sendBookingEmails = vi.fn();
vi.mock("./notify", () => ({ sendBookingEmails }));

const { bookFreeAssessment, packagePrice, startCheckout } = await import("./checkout");

const input = (over: Partial<CheckoutInput> = {}): CheckoutInput => ({
  packageId: "light",
  locationId: "prolab",
  start: "2027-01-04T23:00:00.000Z",
  customer: { name: "Pat Parent", email: "pat@example.com", phone: "(208) 555-0100" },
  athletes: [{ name: "Sam", age: 12, skillLevel: "beginner" }],
  notes: "",
  agreedToPolicies: true,
  ...over,
});

beforeEach(() => {
  rpc.mockReset();
  createSession.mockReset().mockResolvedValue({ id: "cs_test_1", url: "https://checkout.stripe.com/c/pay/cs_test_1" });
  sendBookingEmails.mockReset().mockResolvedValue(undefined);
  tableResult.data = null;
  tableResult.error = null;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("paid checkout", () => {
  it("charges the price the database returns, never one from the browser", async () => {
    rpc.mockResolvedValue({
      data: { purchase_id: "pur_1", booking_id: "b_1", amount_cents: 20000, package_name: "Light Package", sessions: 4, email: "pat@example.com" },
      error: null,
    });
    const r = await startCheckout(input({ bringingOthers: true, bringingNote: "Jake" }), {
      origin: "https://site.test",
      signedInEmail: null,
    });
    expect(r).toEqual({ status: "redirect", url: "https://checkout.stripe.com/c/pay/cs_test_1" });

    expect(rpc).toHaveBeenCalledWith("start_checkout", expect.not.objectContaining({ p_price_cents: expect.anything() }));
    expect(rpc).toHaveBeenCalledWith("start_checkout", expect.objectContaining({ p_bringing_others: true, p_bringing_note: "Jake" }));
    const session = createSession.mock.calls[0][0];
    expect(session.line_items[0].price_data.unit_amount).toBe(20000);
    expect(session.line_items[0].price_data.product_data.description).toMatch(/^4 sessions/);
    expect(sendBookingEmails).not.toHaveBeenCalled(); // sent once Stripe confirms the payment
  });
});

describe("free assessment", () => {
  it("books it, sends the confirmation emails, and never opens Stripe", async () => {
    rpc.mockResolvedValue({ data: { purchase_id: "pur_free", booking_id: "b_free", email: "pat@example.com" }, error: null });
    const r = await bookFreeAssessment(input({ packageId: "assessment" }), { signedInEmail: "pat@example.com" });
    expect(r).toEqual({ status: "booked", bookingId: "b_free" });
    expect(rpc).toHaveBeenCalledWith(
      "book_free_assessment",
      expect.objectContaining({ p_package_id: "assessment", p_agreed_to_policies: true, p_signed_in_email: "pat@example.com" }),
    );
    expect(sendBookingEmails).toHaveBeenCalledWith("pur_free", false);
    expect(createSession).not.toHaveBeenCalled();
  });

  it("turns 'already had one' into a friendly ALREADY_USED answer, with no emails", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { message: "You've already had your free Assessment & Evaluation (one per client).", hint: "ALREADY_USED", code: "P0001" },
    });
    const r = await bookFreeAssessment(input({ packageId: "assessment" }), { signedInEmail: null });
    expect(r).toMatchObject({ status: "error", code: "ALREADY_USED" });
    expect(sendBookingEmails).not.toHaveBeenCalled();
  });

  it("says the time is taken when it is", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "taken", hint: "SLOT_TAKEN", code: "P0001" } });
    const r = await bookFreeAssessment(input({ packageId: "assessment" }), { signedInEmail: null });
    expect(r).toMatchObject({ status: "error", code: "SLOT_TAKEN" });
  });
});

describe("packagePrice", () => {
  it("reads the price from the packages table", async () => {
    tableResult.data = { price_cents: 0 };
    expect(await packagePrice("assessment")).toBe(0);
    tableResult.data = null;
    expect(await packagePrice("gone")).toBeNull();
  });
});
