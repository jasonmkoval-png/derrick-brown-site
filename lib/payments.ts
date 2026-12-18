/**
 * PAYMENTS (browser side): Stripe Checkout.
 *
 * createCheckoutSession() asks this site's server (app/api/checkout) to hold
 * the slot and open a Stripe payment page, then the browser goes there. Card
 * details are typed on Stripe's page only, never on this site. The server
 * decides the price from the packages table: nothing here sends a price.
 * After payment, Stripe's webhook (app/api/stripe/webhook) confirms the
 * booking, and Stripe sends the customer to /book/confirmation.
 * A free package (the Assessment) skips Stripe: the server books it right
 * away and answers { status: "booked" }.
 */
import type { CheckoutInput } from "@/lib/data";
import { supabase } from "@/lib/supabase";

export type CheckoutSessionResult =
  /** Send the browser to Stripe's payment page. */
  | { status: "redirect"; url: string }
  /** A free package (the Assessment): booked right away, no payment. */
  | { status: "booked"; bookingId: string }
  | {
      status: "error";
      /** ALREADY_USED: this client has already had their free assessment. */
      code: "SLOT_TAKEN" | "INVALID" | "RATE_LIMITED" | "ALREADY_USED" | "UNKNOWN";
      message: string;
    };

/** Shown when the Vercel Firewall blocks rapid repeat tries. */
export const TOO_MANY_TRIES = "Too many tries in a short time. Please wait a minute and try again.";

export async function createCheckoutSession(input: CheckoutInput): Promise<CheckoutSessionResult> {
  try {
    // If the visitor is signed in, send their sign-in token so the server can
    // check who they are (it only lets signed-in customers update saved details).
    const { data } = await supabase().auth.getSession();
    const token = data.session?.access_token;

    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(input),
    });
    const result = (await res.json().catch(() => null)) as CheckoutSessionResult | null;
    if (result?.status === "redirect" || result?.status === "booked" || result?.status === "error") return result;
    // Blocked by the Vercel Firewall rule (its answer isn't from this site).
    if (res.status === 429) return { status: "error", code: "RATE_LIMITED", message: TOO_MANY_TRIES };
  } catch {
    // Network problem: fall through to the message below.
  }
  return {
    status: "error",
    code: "UNKNOWN",
    message: "We couldn't reach the payment page. Nothing was charged; please check your connection and try again.",
  };
}
