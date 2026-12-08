import type { NextRequest } from "next/server";
import { checkoutStatus, isStripeSessionId } from "@/lib/server/checkout";

/**
 * GET /api/checkout/status?session_id=cs_…: used by the success page
 * (/book/confirmation) to learn whether the payment has been confirmed.
 * The session id is a long random code only the buyer has (Stripe puts it
 * in their return link). Answers only paid/pending/released and the
 * booking id, which the confirmation page then shows.
 */
export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get("session_id");
  if (!isStripeSessionId(sessionId)) return Response.json({ state: "not_found" }, { status: 400 });
  try {
    return Response.json(await checkoutStatus(sessionId), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[checkout status]", err);
    return Response.json({ error: "Could not check the payment" }, { status: 500 });
  }
}
