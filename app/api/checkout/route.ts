import type { NextRequest } from "next/server";
import { parseCheckoutInput, signedInEmail, startCheckout } from "@/lib/server/checkout";
import { clientIp, LIMITS, openHolds, takeLimit } from "@/lib/server/rate-limit";

/**
 * POST /api/checkout: called when the customer clicks Pay.
 * Runs only on the server, so the Stripe and Supabase secret keys stay here.
 * Answers { status: "redirect", url } (send the browser to Stripe) or
 * { status: "error", code, message }.
 */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (body && typeof body === "object" && (body as Record<string, unknown>).agreedToPolicies !== true) {
    return Response.json(
      { status: "error", code: "INVALID", message: "Please agree to the booking policies before paying." },
      { status: 400 },
    );
  }
  const input = parseCheckoutInput(body);
  if (!input) {
    return Response.json(
      { status: "error", code: "INVALID", message: "Some booking details are missing. Please check the form and try again." },
      { status: 400 },
    );
  }

  // Limits: one person can't hold lots of time slots without paying, and one
  // internet connection can't start checkout over and over.
  if ((await openHolds(input.customer.email)) >= LIMITS.openHoldsPerEmail) {
    return Response.json(
      {
        status: "error",
        code: "RATE_LIMITED",
        message:
          "You already have payments in progress. Finish paying on the Stripe page you opened, or wait about 30 minutes for those to expire, then try again.",
      },
      { status: 429 },
    );
  }
  if (!(await takeLimit("checkout-ip", clientIp(request.headers), LIMITS.checkoutPerIp))) {
    return Response.json(
      { status: "error", code: "RATE_LIMITED", message: "Too many payment attempts. Please wait a little while and try again." },
      { status: 429 },
    );
  }

  try {
    const result = await startCheckout(input, {
      origin: request.nextUrl.origin,
      signedInEmail: await signedInEmail(request.headers.get("authorization")),
    });
    const status = result.status === "redirect" ? 200 : result.code === "SLOT_TAKEN" ? 409 : result.code === "INVALID" ? 400 : 500;
    return Response.json(result, { status });
  } catch (err) {
    console.error("[checkout] unexpected error", err);
    return Response.json(
      { status: "error", code: "UNKNOWN", message: "Something went wrong. Nothing was charged; please try again." },
      { status: 500 },
    );
  }
}
