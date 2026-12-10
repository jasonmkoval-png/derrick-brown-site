import type { NextRequest } from "next/server";
import { parseCheckoutInput, signedInEmail, startCheckout } from "@/lib/server/checkout";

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
