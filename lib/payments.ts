/**
 * PAYMENTS — placeholder. No money moves and no card details are collected.
 *
 * TODO: Stripe Checkout. When connecting Stripe:
 *   1. Add an API route (app/api/checkout/route.ts) that creates a Stripe
 *      Checkout Session with STRIPE_SECRET_KEY, using the package price from
 *      the server (never trust a price sent by the browser), and returns
 *      { status: "redirect", url }. Put the booking details in the session's
 *      metadata.
 *   2. Change createCheckoutSession() below to POST to that route and send
 *      the browser to `url`.
 *   3. Add a Stripe webhook route (checkout.session.completed) that calls
 *      completeCheckout() on the server with the Supabase service role, then
 *      Stripe redirects to /book/confirmation?session_id=… .
 * Stripe calculates and shows the fees ("+ applicable fees") at checkout.
 */
import { completeCheckout, DataError, type CheckoutInput } from "@/lib/data";
import { newId } from "@/lib/id";

export type CheckoutSessionResult =
  | { status: "paid"; bookingId: string }
  /** What real Stripe will return: send the browser to Stripe's page. */
  | { status: "redirect"; url: string }
  | { status: "error"; code: "DECLINED" | "SLOT_TAKEN" | "INVALID" | "UNKNOWN"; message: string };

/**
 * MOCK: waits briefly, pretends payment succeeded, then records the purchase
 * and first booking.
 * Dev-only test hook: a contact email starting with "decline@" simulates a
 * declined payment, so the error screen can be checked.
 */
export async function createCheckoutSession(input: CheckoutInput): Promise<CheckoutSessionResult> {
  await new Promise((r) => setTimeout(r, 900));

  if (input.customer.email.trim().toLowerCase().startsWith("decline@")) {
    return {
      status: "error",
      code: "DECLINED",
      message: "The payment was declined (test). Nothing was charged and your time is not booked.",
    };
  }

  try {
    const result = await completeCheckout({ ...input, stripeCheckoutSessionId: newId("mock_cs") });
    return { status: "paid", bookingId: result.booking.id };
  } catch (err) {
    if (err instanceof DataError) {
      return {
        status: "error",
        code: err.code === "SLOT_TAKEN" ? "SLOT_TAKEN" : "INVALID",
        message: err.message,
      };
    }
    return { status: "error", code: "UNKNOWN", message: "Something went wrong. Nothing was charged; please try again." };
  }
}
