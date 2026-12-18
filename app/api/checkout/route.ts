import type { NextRequest } from "next/server";
import { bookFreeAssessment, packagePrice, parseCheckoutInput, signedInEmail, startCheckout } from "@/lib/server/checkout";
import { clientIp, LIMITS, openHolds, takeLimit } from "@/lib/server/rate-limit";

/**
 * POST /api/checkout: called when the customer clicks Pay (or "Book free
 * assessment"). Runs only on the server, so the Stripe and Supabase secret
 * keys stay here. Answers { status: "redirect", url } (send the browser to
 * Stripe), { status: "booked", bookingId } (a free package, booked with no
 * payment) or { status: "error", code, message }.
 */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (body && typeof body === "object" && (body as Record<string, unknown>).agreedToPolicies !== true) {
    return Response.json(
      { status: "error", code: "INVALID", message: "Please agree to the booking policies before booking." },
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

  try {
    // The price comes from the packages table, never from the browser.
    const price = await packagePrice(input.packageId);
    if (price === null) {
      return Response.json(
        { status: "error", code: "INVALID", message: "That package is no longer available. Please choose another." },
        { status: 400 },
      );
    }
    const ip = clientIp(request.headers);

    // FREE (the Assessment & Evaluation): book it now, no Stripe. Limited
    // per internet connection, since each one takes a slot without payment.
    if (price === 0) {
      if (
        !(await takeLimit("free-ip", ip, LIMITS.freePerIp)) ||
        !(await takeLimit("checkout-ip", ip, LIMITS.checkoutPerIp))
      ) {
        return Response.json(
          { status: "error", code: "RATE_LIMITED", message: "Too many bookings from this connection. Please try again tomorrow." },
          { status: 429 },
        );
      }
      const result = await bookFreeAssessment(input, {
        signedInEmail: await signedInEmail(request.headers.get("authorization")),
      });
      return Response.json(result, { status: statusFor(result) });
    }

    // PAID: limits so one person can't hold lots of time slots without
    // paying, and one internet connection can't start checkout over and over.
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
    if (!(await takeLimit("checkout-ip", ip, LIMITS.checkoutPerIp))) {
      return Response.json(
        { status: "error", code: "RATE_LIMITED", message: "Too many payment attempts. Please wait a little while and try again." },
        { status: 429 },
      );
    }

    const result = await startCheckout(input, {
      origin: request.nextUrl.origin,
      signedInEmail: await signedInEmail(request.headers.get("authorization")),
    });
    return Response.json(result, { status: statusFor(result) });
  } catch (err) {
    console.error("[checkout] unexpected error", err);
    return Response.json(
      { status: "error", code: "UNKNOWN", message: "Something went wrong. Nothing was charged; please try again." },
      { status: 500 },
    );
  }
}

function statusFor(result: Awaited<ReturnType<typeof startCheckout>>): number {
  if (result.status !== "error") return 200;
  switch (result.code) {
    case "SLOT_TAKEN":
    case "ALREADY_USED":
      return 409;
    case "INVALID":
      return 400;
    case "RATE_LIMITED":
      return 429;
    default:
      return 500;
  }
}
