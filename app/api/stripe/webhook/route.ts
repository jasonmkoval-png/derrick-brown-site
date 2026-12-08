import type Stripe from "stripe";
import { confirmCheckout, releaseCheckout } from "@/lib/server/checkout";
import { stripe } from "@/lib/server/stripe";

/**
 * POST /api/stripe/webhook: Stripe calls this to say what happened to a
 * payment. Runs only on the server.
 *
 * Every message is checked with STRIPE_WEBHOOK_SECRET first: Stripe signs
 * it, so a message someone else sends here (pretending a payment went
 * through) is refused.
 *
 * Events handled (choose these when creating the webhook in Stripe):
 *   checkout.session.completed               paid → confirm the booking
 *   checkout.session.async_payment_succeeded paid later (e.g. bank transfer) → confirm
 *   checkout.session.async_payment_failed    bank payment failed → release the slot
 *   checkout.session.expired                 not paid within 30 min → release the slot
 *
 * Answering with an error makes Stripe try again later (for up to 3 days),
 * so a short database hiccup doesn't lose a payment.
 */
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[stripe webhook] STRIPE_WEBHOOK_SECRET is not set");
    return new Response("Webhook not configured", { status: 500 });
  }

  // The signature is checked against the exact text Stripe sent, so read it raw.
  const body = await request.text();
  const signature = request.headers.get("stripe-signature");
  let event: Stripe.Event;
  try {
    if (!signature) throw new Error("missing stripe-signature header");
    event = stripe().webhooks.constructEvent(body, signature, secret);
  } catch (err) {
    console.warn("[stripe webhook] signature check failed:", (err as Error).message);
    return new Response("Invalid signature", { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object;
        // "unpaid" = a delayed method (e.g. bank transfer) still processing:
        // wait for async_payment_succeeded. "no_payment_required" can't happen
        // here (every package has a price) but would also not be a payment.
        if (session.payment_status !== "paid") break;
        const purchaseId = purchaseIdOf(session);
        if (!purchaseId) break;
        const r = await confirmCheckout(purchaseId, session.id);
        if (r.result === "slot_lost") {
          // Paid, but the hold ran out and someone else booked that time. The
          // customer keeps all their sessions to book from /account.
          console.error(
            `[stripe webhook] PAID BUT SLOT LOST: purchase ${purchaseId} (Stripe ${session.id}). ` +
              "Contact the customer to pick a new time.",
          );
        } else {
          console.log(`[stripe webhook] ${r.result}: purchase ${purchaseId}, booking ${r.booking_id}`);
        }
        break;
      }

      case "checkout.session.expired":
      case "checkout.session.async_payment_failed": {
        const session = event.data.object;
        const purchaseId = purchaseIdOf(session);
        if (!purchaseId) break;
        const released = await releaseCheckout(purchaseId);
        console.log(`[stripe webhook] ${event.type}: purchase ${purchaseId}${released ? " released" : " (nothing to release)"}`);
        break;
      }

      default:
        // Other events are not used by this site.
        break;
    }
  } catch (err) {
    console.error(`[stripe webhook] failed to handle ${event.type} ${event.id}`, err);
    return new Response("Could not process event", { status: 500 });
  }

  return Response.json({ received: true });
}

/** The purchase id saved when the Stripe page was created (lib/server/checkout.ts). */
function purchaseIdOf(session: Stripe.Checkout.Session): string | null {
  const id = session.metadata?.purchase_id || session.client_reference_id;
  if (!id) console.warn(`[stripe webhook] session ${session.id} has no purchase id (not from this site?)`);
  return id || null;
}
