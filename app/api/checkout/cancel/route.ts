import { cancelCheckout, isStripeSessionId } from "@/lib/server/checkout";

/**
 * POST /api/checkout/cancel { session_id }: used by the cancel page
 * (/book/cancelled) when the customer leaves Stripe without paying. Closes
 * the Stripe page and frees the held slot right away.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { session_id?: unknown } | null;
  const sessionId = body?.session_id;
  if (!isStripeSessionId(sessionId)) return Response.json({ state: "not_found" }, { status: 400 });
  try {
    return Response.json(await cancelCheckout(sessionId));
  } catch (err) {
    console.error("[checkout cancel]", err);
    return Response.json({ error: "Could not cancel the payment" }, { status: 500 });
  }
}
