import "server-only";
import { createHash } from "node:crypto";
import { supabaseAdmin } from "./supabase-admin";

/**
 * RATE LIMITS: stop one person (or a script) from flooding the gym request
 * form or tying up Derrick's calendar with unpaid checkouts.
 *
 * Counts are kept in Supabase (rate_limit_hits, see supabase/schema.sql).
 * Emails and IP addresses are scrambled before saving, so the table never
 * holds anyone's real address.
 *
 * If the database can't be reached (or the SQL hasn't been run yet), the
 * limits let the request through: a hiccup should never block a real
 * customer from paying. The Vercel Firewall rule is the other safety net.
 */

export const LIMITS = {
  /** Gym requests from one email address per day. */
  gymPerEmail: { limit: 3, windowSeconds: 24 * 60 * 60 },
  /** Gym requests from one internet connection per day (a family or a gym's Wi-Fi). */
  gymPerIp: { limit: 10, windowSeconds: 24 * 60 * 60 },
  /** Times one internet connection can start checkout per hour. */
  checkoutPerIp: { limit: 10, windowSeconds: 60 * 60 },
  /** Unpaid checkouts one email can have holding a time slot at once. */
  openHoldsPerEmail: 2,
  /**
   * Free assessments booked from one internet connection per day. Each one
   * takes a real slot on the calendar with no payment, so this stops one
   * person filling the calendar using made-up emails.
   */
  freePerIp: { limit: 3, windowSeconds: 24 * 60 * 60 },
} as const;

type Window = { limit: number; windowSeconds: number };

/**
 * The visitor's IP address. On Vercel these headers are set by Vercel
 * itself, so a visitor can't fake them. Null when running on your computer
 * without them (the IP limits are then skipped).
 */
export function clientIp(headers: Headers): string | null {
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real;
  const first = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return first || null;
}

/** Scrambles an email or IP into a code that can't be turned back into it. */
export function scramble(value: string): string {
  return createHash("sha256").update(`db-rate-limit:${value.trim().toLowerCase()}`).digest("hex").slice(0, 40);
}

/**
 * Counts one try for this kind + key. Returns false when the limit for the
 * time window is already used up (that try is not counted).
 */
export async function takeLimit(kind: string, rawKey: string | null, w: Window): Promise<boolean> {
  if (!rawKey) return true;
  try {
    const { data, error } = await supabaseAdmin().rpc("rate_limit_take", {
      p_kind: kind,
      p_key: scramble(rawKey),
      p_limit: w.limit,
      p_window_seconds: w.windowSeconds,
    });
    if (error) throw new Error(error.message);
    return data !== false;
  } catch (err) {
    console.error(`[rate limit] could not check ${kind}; letting the request through`, err);
    return true;
  }
}

/** How many unpaid checkouts this email has holding a time slot right now. */
export async function openHolds(email: string): Promise<number> {
  try {
    const { data, error } = await supabaseAdmin().rpc("open_holds_for_email", { p_email: email });
    if (error) throw new Error(error.message);
    return typeof data === "number" ? data : 0;
  } catch (err) {
    console.error("[rate limit] could not count open holds; letting the request through", err);
    return 0;
  }
}
