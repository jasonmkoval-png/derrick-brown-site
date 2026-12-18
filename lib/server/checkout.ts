import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import type { CheckoutInput } from "@/lib/data";
import type { CheckoutSessionResult } from "@/lib/payments";
import { formatLongDate, formatTimeRange } from "@/lib/time";
import type { SkillLevel } from "@/lib/types";
import { BRINGING_NOTE_MAX, NOTES_MAX } from "@/lib/validation";
import { sendBookingEmails } from "./notify";
import { stripe } from "./stripe";
import { supabaseAdmin } from "./supabase-admin";

/**
 * CHECKOUT, server side. The flow:
 *   1. startCheckout(): the customer clicked Pay. Save the purchase and first
 *      booking as "pending" (this holds the slot; see start_checkout in
 *      supabase/schema.sql), then create a Stripe Checkout page for the price
 *      in the packages table and return its address.
 *   2. The customer pays on Stripe's page (or doesn't).
 *   3. Stripe's webhook (app/api/stripe/webhook) confirms or releases it.
 *
 * FREE packages (the Assessment & Evaluation) never go to Stripe:
 * bookFreeAssessment() books them in one step (book_free_assessment in
 * supabase/schema.sql), then sends the same confirmation emails.
 */

/** Stripe's payment page closes after this long (Stripe's minimum is 30). */
const STRIPE_PAGE_MINUTES = 31;

type ErrorResult = Extract<CheckoutSessionResult, { status: "error" }>;
const error = (code: ErrorResult["code"], message: string): ErrorResult => ({ status: "error", code, message });

const NOTHING_CHARGED = "Nothing was charged and your time is not booked. Please try again.";

/** Turns a database error into a message that is safe to show the visitor. */
function dbError(e: PostgrestError): ErrorResult {
  if (e.hint === "SLOT_TAKEN" || e.code === "23P01") {
    return error("SLOT_TAKEN", "Sorry, that time was just taken or is no longer available. Please pick another time.");
  }
  if (e.hint === "VALIDATION" || e.hint === "NOT_FOUND") return error("INVALID", e.message);
  if (e.hint === "ALREADY_USED") return error("ALREADY_USED", e.message);
  console.error("[checkout] database error", e);
  return error("UNKNOWN", `Something went wrong. ${NOTHING_CHARGED}`);
}

const SKILLS: SkillLevel[] = ["beginner", "intermediate", "advanced"];
const str = (v: unknown, max: number) => (typeof v === "string" && v.trim().length <= max ? v : null);

/**
 * Checks the SHAPE of what the browser sent. The database checks the rest
 * (package exists, athlete count, valid email, slot free). There is
 * deliberately no price here: the browser never decides the price.
 */
export function parseCheckoutInput(body: unknown): CheckoutInput | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const c = (b.customer ?? {}) as Record<string, unknown>;
  const packageId = str(b.packageId, 64);
  const locationId = str(b.locationId, 64);
  const start = str(b.start, 40);
  const name = str(c.name, 120);
  const email = str(c.email, 254);
  const phone = str(c.phone, 40);
  const notes = b.notes == null ? "" : str(b.notes, NOTES_MAX);
  if (!packageId || !locationId || !start || Number.isNaN(Date.parse(start))) return null;
  if (name == null || email == null || phone == null || notes == null) return null;
  if (!Array.isArray(b.athletes) || b.athletes.length < 1 || b.athletes.length > 8) return null;
  if (b.agreedToPolicies !== true) return null;
  // Optional "bringing anyone?" answer: true, false, or not answered.
  if (b.bringingOthers != null && typeof b.bringingOthers !== "boolean") return null;
  const bringingNote = b.bringingNote == null ? "" : str(b.bringingNote, BRINGING_NOTE_MAX);
  if (bringingNote == null) return null;
  const bringingOthers = (b.bringingOthers as boolean | undefined) ?? null;

  const athletes: CheckoutInput["athletes"] = [];
  for (const a of b.athletes as Record<string, unknown>[]) {
    const aName = str(a?.name, 120);
    const age = Number(a?.age);
    const skill = a?.skillLevel as SkillLevel;
    if (aName == null || !Number.isInteger(age) || !SKILLS.includes(skill)) return null;
    athletes.push({ name: aName, age, skillLevel: skill });
  }
  return {
    packageId,
    locationId,
    start,
    customer: { name, email, phone },
    athletes,
    notes,
    agreedToPolicies: true,
    bringingOthers,
    bringingNote: bringingOthers ? bringingNote.trim() : "",
  };
}

/**
 * The visitor's confirmed email, if they are signed in. The browser sends
 * its Supabase sign-in token; Supabase checks it, so it can't be faked.
 * Used only to decide whether saved details may be updated.
 */
export async function signedInEmail(authorization: string | null): Promise<string | null> {
  const token = authorization?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return null;
  const { data, error: e } = await supabaseAdmin().auth.getUser(token);
  if (e || !data.user?.email || !data.user.email_confirmed_at) return null;
  return data.user.email.toLowerCase();
}

type Started = {
  purchase_id: string;
  booking_id: string;
  amount_cents: number;
  package_name: string;
  sessions: number;
  email: string;
};

/** Frees the held slot of a purchase that won't be paid. Safe to call twice. */
export async function releaseCheckout(purchaseId: string): Promise<boolean> {
  const { data, error: e } = await supabaseAdmin().rpc("release_checkout", { p_purchase_id: purchaseId });
  if (e) throw new Error(`release_checkout failed: ${e.message}`);
  return data === true;
}

export type ConfirmResult = {
  /** confirmed; already_paid (Stripe sent the message twice); slot_lost (paid, but the time was gone). */
  result: "confirmed" | "already_paid" | "slot_lost";
  purchase_id: string;
  booking_id: string | null;
  booking_status: string;
};

/**
 * Payment succeeded: mark the purchase paid, create its session credits and
 * confirm the first booking (confirm_checkout in supabase/schema.sql).
 * Safe to call more than once.
 */
export async function confirmCheckout(purchaseId: string, stripeSessionId: string): Promise<ConfirmResult> {
  const { data, error: e } = await supabaseAdmin().rpc("confirm_checkout", {
    p_purchase_id: purchaseId,
    p_stripe_checkout_session_id: stripeSessionId,
  });
  if (e) throw new Error(`confirm_checkout failed: ${e.message}`);
  const r = data as ConfirmResult;
  // First time this payment is confirmed (not a repeat from Stripe): send the emails.
  if (r.result !== "already_paid") await sendBookingEmails(purchaseId, r.result === "slot_lost");
  return r;
}

/** What the success and cancel pages learn about a Stripe checkout. */
export type CheckoutState =
  | { state: "paid"; bookingId: string | null; slotLost: boolean }
  | { state: "pending" }
  | { state: "released" }
  | { state: "not_found" };

/** Stripe Checkout Session ids look like cs_test_a1B2… / cs_live_… */
export const isStripeSessionId = (v: unknown): v is string =>
  typeof v === "string" && /^cs_[A-Za-z0-9_]{10,250}$/.test(v);

type PurchaseLookup = { id: string; status: string; bookings: { id: string; status: string; created_at: string }[] };

async function findPurchase(stripeSessionId: string): Promise<PurchaseLookup | null> {
  const { data, error: e } = await supabaseAdmin()
    .from("purchases")
    .select("id, status, bookings!bookings_purchase_id_fkey(id, status, created_at)")
    .eq("stripe_checkout_session_id", stripeSessionId)
    .maybeSingle<PurchaseLookup>();
  if (e) throw new Error(`purchase lookup failed: ${e.message}`);
  return data;
}

function paidState(p: PurchaseLookup): CheckoutState {
  const first = [...p.bookings].sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
  return { state: "paid", bookingId: first?.id ?? null, slotLost: !first || first.status === "cancelled" };
}

/**
 * For the success page. Normally the webhook has already confirmed the
 * booking. If it hasn't arrived yet, ask Stripe directly (with the secret
 * key, so this can't be faked) and confirm here; confirm_checkout is safe
 * to run twice, so whichever comes first wins and the other does nothing.
 */
export async function checkoutStatus(stripeSessionId: string): Promise<CheckoutState> {
  const p = await findPurchase(stripeSessionId);
  if (!p) return { state: "not_found" };
  if (p.status === "paid") return paidState(p);

  const session = await stripe().checkout.sessions.retrieve(stripeSessionId);
  const belongs = (session.metadata?.purchase_id || session.client_reference_id) === p.id;
  if (belongs && session.payment_status === "paid") {
    const r = await confirmCheckout(p.id, stripeSessionId);
    return { state: "paid", bookingId: r.booking_id, slotLost: r.result === "slot_lost" };
  }
  if (session.status === "expired" || p.status === "expired") {
    await releaseCheckout(p.id);
    return { state: "released" };
  }
  return { state: "pending" };
}

/**
 * For the cancel page (the customer pressed back on Stripe's page): close
 * the Stripe page so it can't be paid any more, then free the slot right
 * away instead of waiting 30 minutes.
 */
export async function cancelCheckout(stripeSessionId: string): Promise<CheckoutState> {
  const p = await findPurchase(stripeSessionId);
  if (!p) return { state: "not_found" };
  if (p.status === "paid") return paidState(p);

  const session = await stripe().checkout.sessions.retrieve(stripeSessionId);
  if (session.status === "complete") {
    // They paid after all (e.g. in another tab): let checkoutStatus confirm it.
    return checkoutStatus(stripeSessionId);
  }
  if (session.status === "open") {
    try {
      await stripe().checkout.sessions.expire(stripeSessionId);
    } catch (err) {
      // Expiring fails if it was paid at this very moment: check again.
      console.warn("[checkout] could not expire Stripe session", (err as Error).message);
      const again = await stripe().checkout.sessions.retrieve(stripeSessionId);
      if (again.status === "complete") return checkoutStatus(stripeSessionId);
    }
  }
  await releaseCheckout(p.id);
  return { state: "released" };
}

/**
 * The price of an active package, from the packages table (null if there's
 * no such package). Decides whether a booking goes to Stripe or is free.
 */
export async function packagePrice(packageId: string): Promise<number | null> {
  const { data, error: e } = await supabaseAdmin()
    .from("packages")
    .select("price_cents")
    .eq("id", packageId)
    .eq("active", true)
    .maybeSingle<{ price_cents: number }>();
  if (e) throw new Error(`package lookup failed: ${e.message}`);
  return data ? data.price_cents : null;
}

/**
 * Books a free package (the Assessment & Evaluation): no payment step. The
 * database checks the slot, the policies box and the one-per-client limit,
 * then confirms the booking and its session credit. Sends the same emails
 * as a paid booking.
 */
export async function bookFreeAssessment(
  input: CheckoutInput,
  opts: { signedInEmail: string | null },
): Promise<CheckoutSessionResult> {
  const { data, error: e } = await supabaseAdmin().rpc("book_free_assessment", {
    p_package_id: input.packageId,
    p_location_id: input.locationId,
    p_start: input.start,
    p_name: input.customer.name,
    p_email: input.customer.email,
    p_phone: input.customer.phone,
    p_athletes: input.athletes,
    p_notes: input.notes || null,
    p_signed_in_email: opts.signedInEmail,
    p_agreed_to_policies: input.agreedToPolicies === true,
  });
  if (e) {
    const r = dbError(e);
    // Nothing is charged on this path, so say "not booked" rather than "nothing was charged".
    return r.code === "UNKNOWN" ? error("UNKNOWN", "Something went wrong and your time is not booked. Please try again.") : r;
  }
  const booked = data as { purchase_id: string; booking_id: string };
  await sendBookingEmails(booked.purchase_id, false);
  return { status: "booked", bookingId: booked.booking_id };
}

export async function startCheckout(
  input: CheckoutInput,
  opts: { origin: string; signedInEmail: string | null },
): Promise<CheckoutSessionResult> {
  const db = supabaseAdmin();

  // 1. Save as pending and hold the slot (price comes from the packages table).
  const { data, error: e } = await db.rpc("start_checkout", {
    p_package_id: input.packageId,
    p_location_id: input.locationId,
    p_start: input.start,
    p_name: input.customer.name,
    p_email: input.customer.email,
    p_phone: input.customer.phone,
    p_athletes: input.athletes,
    p_notes: input.notes || null,
    p_signed_in_email: opts.signedInEmail,
    p_bringing_others: input.bringingOthers ?? null,
    p_bringing_note: input.bringingOthers ? input.bringingNote || null : null,
  });
  if (e) return dbError(e);
  const held = data as Started;

  // 2. Create Stripe's payment page for that price.
  try {
    const { data: booking } = await db
      .from("bookings")
      .select("start_at, end_at")
      .eq("id", held.booking_id)
      .single<{ start_at: string; end_at: string }>();
    const when = booking ? `${formatLongDate(booking.start_at)}, ${formatTimeRange(booking.start_at, booking.end_at)}` : "";
    const sessions = held.sessions === 1 ? "1 session" : `${held.sessions} sessions`;

    const session = await stripe().checkout.sessions.create(
      {
        mode: "payment",
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: "usd",
              unit_amount: held.amount_cents,
              product_data: {
                name: held.package_name,
                description: when ? `${sessions}. First session: ${when} (Boise time).` : sessions,
              },
            },
          },
        ],
        customer_email: held.email,
        // How the webhook finds the purchase again.
        client_reference_id: held.purchase_id,
        // policies_accepted_at: when the customer ticked the policies box (kept on Stripe's record).
        metadata: {
          purchase_id: held.purchase_id,
          booking_id: held.booking_id,
          policies_accepted_at: new Date().toISOString(),
        },
        payment_intent_data: { metadata: { purchase_id: held.purchase_id } },
        expires_at: Math.floor(Date.now() / 1000) + STRIPE_PAGE_MINUTES * 60,
        success_url: `${opts.origin}/book/confirmation?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${opts.origin}/book/cancelled?session_id={CHECKOUT_SESSION_ID}`,
      },
      // If this request is ever retried, Stripe returns the same page instead of making a second one.
      { idempotencyKey: `checkout_${held.purchase_id}` },
    );
    if (!session.url) throw new Error("Stripe returned no checkout URL");

    // 3. Remember which Stripe page belongs to this purchase (for the success page).
    const saved = await db
      .from("purchases")
      .update({ stripe_checkout_session_id: session.id })
      .eq("id", held.purchase_id);
    if (saved.error) {
      await stripe().checkout.sessions.expire(session.id).catch(() => {});
      throw new Error(`Could not save Stripe session id: ${saved.error.message}`);
    }

    return { status: "redirect", url: session.url };
  } catch (err) {
    console.error("[checkout] could not create Stripe Checkout", err);
    await releaseCheckout(held.purchase_id).catch((x) => console.error("[checkout] release failed", x));
    return error("UNKNOWN", `We couldn't open the payment page. ${NOTHING_CHARGED}`);
  }
}
