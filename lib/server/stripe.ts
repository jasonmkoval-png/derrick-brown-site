import "server-only";
import Stripe from "stripe";

/**
 * Stripe, for the SERVER only (route handlers). "server-only" above makes
 * the build fail if browser code ever imports this file, so
 * STRIPE_SECRET_KEY can never end up in the browser.
 *
 * Which Stripe account is used depends only on STRIPE_SECRET_KEY (plus
 * STRIPE_WEBHOOK_SECRET for the webhook): switching to Derrick's account
 * means changing those environment variables, not code. No product or
 * price ids are stored in Stripe: each payment uses the price from the
 * Supabase packages table.
 */
let client: Stripe | null = null;

export function stripe(): Stripe {
  if (client) return client;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new Error(
      "Stripe is not configured. Set STRIPE_SECRET_KEY (in .env.local for your computer, and in Vercel for the live site).",
    );
  }
  client = new Stripe(key);
  return client;
}

/** True when the key is a TEST key (sk_test_… / rk_test_…): no real money moves. */
export function stripeTestMode(): boolean {
  return /^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY ?? "");
}
