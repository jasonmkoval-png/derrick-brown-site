import { beforeEach, describe, expect, it, vi } from "vitest";

// Stand-ins: no real database or email is touched.
vi.mock("server-only", () => ({}));
const purchase = { data: null as unknown, error: null };
const builder = { select: () => builder, eq: () => builder, single: async () => purchase };
vi.mock("./supabase-admin", () => ({ supabaseAdmin: () => ({ from: () => builder }) }));
const sendEmail = vi.fn();
vi.mock("./email", () => ({ NOTIFY_EMAIL: "derrick@example.com", sendEmail }));

const { sendBookingEmails } = await import("./notify");

const row = (amount: number, bringing: boolean | null, note: string | null) => ({
  id: "pur_1",
  amount_cents: amount,
  sessions: 4,
  customers: { name: "Pat Parent", email: "pat@example.com", phone: "(208) 555-0100" },
  packages: { name: amount ? "Light Package" : "Assessment & Evaluation", sessions: 4 },
  bookings: [
    {
      id: "b_1",
      start_at: "2027-01-04T23:00:00.000Z",
      end_at: "2027-01-05T00:00:00.000Z",
      status: "confirmed",
      created_at: "2026-12-18T00:00:00.000Z",
      bringing_others: bringing,
      bringing_note: note,
      locations: { name: "Prolab", street: "1 Main St", city: "Boise", state: "ID", zip: "83709" },
    },
  ],
  purchase_athletes: [{ athletes: { name: "Sam", age: 12 } }],
});

const toDerrick = () => sendEmail.mock.calls.map((c) => c[0]).find((e) => e.to === "derrick@example.com");
const toCustomer = () => sendEmail.mock.calls.map((c) => c[0]).find((e) => e.to === "pat@example.com");

beforeEach(() => {
  sendEmail.mockReset().mockResolvedValue(true);
});

describe("Derrick's new-booking email", () => {
  it('shows "Bringing others" with the names', async () => {
    purchase.data = row(20000, true, "2 teammates: Jake and Mia");
    await sendBookingEmails("pur_1", false);
    expect(toDerrick().text).toContain("Bringing others: Yes (2 teammates: Jake and Mia)");
  });

  it('says "No" or "Not answered"', async () => {
    purchase.data = row(20000, false, null);
    await sendBookingEmails("pur_1", false);
    expect(toDerrick().text).toContain("Bringing others: No");
    sendEmail.mockClear();
    purchase.data = row(20000, null, null);
    await sendBookingEmails("pur_1", false);
    expect(toDerrick().text).toContain("Bringing others: Not answered");
  });

  it("leaves it out for the free assessment, and shows Free instead of $0", async () => {
    purchase.data = row(0, null, null);
    await sendBookingEmails("pur_1", false);
    expect(toDerrick().text).not.toContain("Bringing others");
    expect(toDerrick().text).toContain("Free");
    expect(toCustomer().text).toContain("Price: Free");
    expect(toCustomer().text).not.toContain("$0");
  });
});
