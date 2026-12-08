/**
 * PAYMENTS (browser side): Stripe Checkout.
 *
 * createCheckoutSession() asks this site's server (app/api/checkout) to hold
 * the slot and open a Stripe payment page, then the browser goes there. Card
 * details are typed on Stripe's page only, never on this site. The server
 * decides the price from the packages table: nothing here sends a price.
 * After payment, Stripe's webhook (app/api/stripe/webhook) confirms the
 * booking, and Stripe sends the customer to /book/confirmation.
 */
import type { CheckoutInput } from "@/lib/data";
import { supabase } from "@/lib/supabase";

export type CheckoutSessionResult =
  /** Send the browser to Stripe's payment page. */
  | { status: "redirect"; url: string }
  | { status: "error"; code: "SLOT_TAKEN" | "INVALID" | "UNKNOWN"; message: string };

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
    const result = (await res.json()) as CheckoutSessionResult;
    if (result?.status === "redirect" || result?.status === "error") return result;
  } catch {
    // Network problem: fall through to the message below.
  }
  return {
    status: "error",
    code: "UNKNOWN",
    message: "We couldn't reach the payment page. Nothing was charged; please check your connection and try again.",
  };
}
