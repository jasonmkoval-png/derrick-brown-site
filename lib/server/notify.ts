import "server-only";
import { bringingLine } from "@/lib/bringing";
import { fullAddress, priceLabel } from "@/lib/format";
import { formatLongDate, formatTimeRange } from "@/lib/time";
import { SITE } from "@/lib/site";
import { NOTIFY_EMAIL, sendEmail } from "./email";
import { supabaseAdmin } from "./supabase-admin";

/**
 * Emails sent after something happens on the site. Each one is
 * best-effort: if sending fails, the booking or request still stands.
 */

type PaidPurchase = {
  id: string;
  amount_cents: number;
  /** Sessions as bought (the package may have changed since). */
  sessions: number;
  customers: { name: string; email: string; phone: string } | null;
  packages: { name: string; sessions: number } | null;
  bookings: {
    id: string;
    start_at: string;
    end_at: string;
    status: string;
    created_at: string;
    bringing_others: boolean | null;
    bringing_note: string | null;
    locations: { name: string; street: string; city: string; state: string; zip: string } | null;
  }[];
  purchase_athletes: { athletes: { name: string; age: number } | null }[];
};

const SITE_URL = () =>
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");

/**
 * After a payment is confirmed, or a free assessment is booked: a
 * confirmation to the customer and a "new booking" note to Derrick.
 * slotLost = paid, but the first time was taken in the meantime (the
 * customer books it again from their account). Never for free bookings.
 */
export async function sendBookingEmails(purchaseId: string, slotLost: boolean): Promise<void> {
  try {
    const { data, error } = await supabaseAdmin()
      .from("purchases")
      .select(
        "id, amount_cents, sessions, customers(name, email, phone), packages(name, sessions), " +
          "bookings!bookings_purchase_id_fkey(id, start_at, end_at, status, created_at, bringing_others, bringing_note, locations(name, street, city, state, zip)), " +
          "purchase_athletes(athletes(name, age))",
      )
      .eq("id", purchaseId)
      .single<PaidPurchase>();
    if (error || !data) {
      console.error("[notify] could not load purchase for emails", purchaseId, error?.message);
      return;
    }

    const customer = data.customers;
    const pkg = data.packages;
    const first = [...data.bookings].sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
    const athleteList = data.purchase_athletes
      .map((pa) => pa.athletes)
      .filter((a): a is { name: string; age: number } => !!a)
      .map((a) => `${a.name} (age ${a.age})`);
    const athletes = athleteList.join(", ");
    const athleteLabel = athleteList.length > 1 ? "Athletes" : "Athlete";
    const free = data.amount_cents === 0;
    const when = first ? `${formatLongDate(first.start_at)}, ${formatTimeRange(first.start_at, first.end_at)}` : "";
    const where = first?.locations ? `${first.locations.name}, ${fullAddress(first.locations)}` : "";
    const count = data.sessions ?? pkg?.sessions ?? 0;
    const sessions = count === 1 ? "1 session" : `${count} sessions`;
    const accountUrl = SITE_URL() ? `${SITE_URL()}/account` : "";
    const policiesUrl = SITE_URL() ? `${SITE_URL()}/policies` : "";

    if (customer) {
      const firstName = customer.name.split(" ")[0] || customer.name;
      const lines = [
        `Hi ${firstName},`,
        slotLost
          ? `Thanks for your payment for ${pkg?.name ?? "your package"}. Unfortunately the time you picked was taken while you were paying, so it couldn't be booked. All ${sessions} are in your account: please pick a new time there, or reply to this email and Derrick will help.`
          : free
            ? `You're booked! Your free ${pkg?.name ?? "assessment"} is confirmed.`
            : `You're booked! Thanks for your payment for ${pkg?.name ?? "your package"}.`,
        slotLost
          ? ""
          : [`First session: ${when} (Boise time)`, where && `Location: ${where}`, athletes && `${athleteLabel}: ${athletes}`]
              .filter(Boolean)
              .join("\n"),
        free
          ? `Package: ${pkg?.name ?? ""} (${sessions})\nPrice: Free`
          : `Package: ${pkg?.name ?? ""} (${sessions})\nPaid: ${priceLabel(data.amount_cents)}`,
        count > 1 && !slotLost
          ? `Your other ${count - 1} sessions are saved in your account to book whenever you're ready.`
          : "",
        accountUrl ? `See or change your bookings: ${accountUrl}` : "",
        free
          ? `Need to cancel? You can cancel from your account before the cutoff and the session goes back into your account to book another time${policiesUrl ? ` (policies: ${policiesUrl})` : ""}.`
          : `Need to cancel? You can cancel from your account before the cutoff and the session goes back into your account. All sales are final${policiesUrl ? ` (policies: ${policiesUrl})` : ""}.`,
        `Questions? Just reply to this email or call (925) 548-3582.`,
        `See you on the court,\n${SITE.name}`,
      ].filter(Boolean);
      await sendEmail({
        to: customer.email,
        subject: slotLost ? "Payment received: please pick a new time" : `You're booked: ${when || pkg?.name || "training session"}`,
        text: lines.join("\n\n"),
        replyTo: NOTIFY_EMAIL,
      });
    }

    await sendEmail({
      to: NOTIFY_EMAIL,
      subject: slotLost
        ? `PAID, TIME LOST: ${customer?.name ?? "customer"} needs a new time`
        : `New ${free ? "free assessment" : "booking"}: ${customer?.name ?? "customer"}, ${when}`,
      text: [
        slotLost
          ? "Someone paid, but their first time was taken while they were paying. Their sessions are in their account. Please contact them to pick a new time."
          : free
            ? "New free assessment booking (no payment)."
            : "New paid booking.",
        [
          `Customer: ${customer?.name ?? "?"}`,
          customer && `Email: ${customer.email}`,
          customer && `Phone: ${customer.phone}`,
          athletes && `Athletes: ${athletes}`,
          `Package: ${pkg?.name ?? "?"} (${sessions}), ${priceLabel(data.amount_cents)}`,
          !slotLost && when && `First session: ${when}`,
          !slotLost && where && `Location: ${where}`,
          !free && first && `Bringing others: ${bringingLine(first.bringing_others, first.bringing_note)}`,
        ]
          .filter(Boolean)
          .join("\n"),
        "Full details are in the admin dashboard.",
      ].join("\n\n"),
      replyTo: customer?.email,
    });
  } catch (err) {
    console.error("[notify] booking emails failed", purchaseId, err);
  }
}

export type GymRequestEmail = {
  name: string;
  email: string;
  phone: string;
  gymName: string;
  gymAddress: string;
  preferredTimes: string;
  notes: string;
};

/** A visitor asked for training at a gym that isn't on the site. */
export async function sendGymRequestEmail(r: GymRequestEmail): Promise<void> {
  await sendEmail({
    to: NOTIFY_EMAIL,
    subject: `Gym request: ${r.gymName} (${r.name})`,
    text: [
      "Someone asked to train at a gym that isn't on the site.",
      [
        `Name: ${r.name}`,
        `Email: ${r.email}`,
        `Phone: ${r.phone}`,
        `Gym: ${r.gymName}`,
        `Address or city: ${r.gymAddress}`,
        r.preferredTimes && `Preferred days and times: ${r.preferredTimes}`,
        r.notes && `Notes: ${r.notes}`,
      ]
        .filter(Boolean)
        .join("\n"),
      "Reply to this email to answer them. It's also in the Requests tab of the admin dashboard.",
    ].join("\n\n"),
    replyTo: r.email,
  });
}
