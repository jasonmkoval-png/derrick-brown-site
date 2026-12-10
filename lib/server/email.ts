import "server-only";

/**
 * EMAIL, server only. Sends through Resend (resend.com) using its web API,
 * so no extra package is needed.
 *
 * Settings (in .env.local for your computer, and in Vercel for the live site):
 *   RESEND_API_KEY  Resend dashboard → API Keys. SERVER ONLY.
 *   EMAIL_FROM      Who emails come from, e.g.
 *                   "Derrick Brown Basketball <bookings@dbtraining.net>".
 *                   Until a domain is verified in Resend, use
 *                   "Derrick Brown Basketball <onboarding@resend.dev>"
 *                   (Resend then only delivers to your own Resend account email).
 *   NOTIFY_EMAIL    Where Derrick's copies go. Defaults to the contact email.
 *
 * Without RESEND_API_KEY nothing is sent (the site works the same, just no
 * emails). A failed email never breaks a booking: errors are only logged.
 */

export const NOTIFY_EMAIL = process.env.NOTIFY_EMAIL || "apttmh.db@gmail.com";

export type Email = {
  to: string;
  subject: string;
  /** Plain-text body. Converted to simple HTML too. */
  text: string;
  replyTo?: string;
};

export function emailConfigured(): boolean {
  return !!process.env.RESEND_API_KEY && !!process.env.EMAIL_FROM;
}

/** Escapes text for HTML and keeps line breaks. */
export function textToHtml(text: string): string {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#111">${escaped
    .split(/\n{2,}/)
    .map((para) => `<p style="margin:0 0 14px">${para.replace(/\n/g, "<br>")}</p>`)
    .join("")}</div>`;
}

/** Sends one email. Returns true if Resend accepted it. Never throws. */
export async function sendEmail(email: Email): Promise<boolean> {
  if (!emailConfigured()) {
    console.log(`[email] not configured, skipped: "${email.subject}"`);
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [email.to],
        subject: email.subject,
        text: email.text,
        html: textToHtml(email.text),
        ...(email.replyTo ? { reply_to: email.replyTo } : {}),
      }),
      // Don't keep Stripe's webhook waiting if Resend is slow.
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      console.error(`[email] Resend refused "${email.subject}" (${res.status}): ${await res.text().catch(() => "")}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error(`[email] could not send "${email.subject}"`, err);
    return false;
  }
}
