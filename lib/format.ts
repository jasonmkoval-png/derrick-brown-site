import type { Location, Package } from "./types";

/** 18000 -> "$180". Shows cents only when there are any: 2917 -> "$29.17". */
export function formatPrice(cents: number): string {
  const dollars = cents / 100;
  return dollars.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Number.isInteger(dollars) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

/** A $0 package (the Assessment & Evaluation): booked without payment. */
export function isFree(pkg: Pick<Package, "priceCents">): boolean {
  return pkg.priceCents === 0;
}

/** Price for people to read: "Free" instead of "$0". */
export function priceLabel(cents: number): string {
  return cents === 0 ? "Free" : formatPrice(cents);
}

/** Length of a session from its start and end, in minutes. */
export function minutesBetween(start: string, end: string): number {
  return Math.round((Date.parse(end) - Date.parse(start)) / 60_000);
}

/**
 * Per-session price label, e.g. "$36/ea". Rounded to whole dollars
 * ($350 / 12 = $29.17 shows as "$29/ea", as Derrick lists it).
 * Single-session packages have no per-session price.
 */
export function perSessionLabel(pkg: Pick<Package, "priceCents" | "sessions">): string | null {
  if (pkg.sessions <= 1) return null;
  return `$${Math.round(pkg.priceCents / pkg.sessions / 100)}/ea`;
}

export function athletesLabel(pkg: Pick<Package, "athletesMax">): string {
  return pkg.athletesMax > 1 ? `Up to ${pkg.athletesMax} athletes` : "1 athlete";
}

export function sessionsLabel(pkg: Pick<Package, "sessions">): string {
  return pkg.sessions === 1 ? "1 session" : `${pkg.sessions} sessions`;
}

export function fullAddress(loc: Pick<Location, "street" | "city" | "state" | "zip">): string {
  return `${loc.street}, ${loc.city}, ${loc.state} ${loc.zip}`;
}

/** Google Maps search link built from the address. No API key needed. */
export function directionsUrl(loc: Pick<Location, "name" | "street" | "city" | "state" | "zip">): string {
  const query = `${loc.name}, ${fullAddress(loc)}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
