/**
 * Booking policies, shown on /policies. Customers must agree to these
 * before they pay (the checkbox on the last booking step).
 *
 * Each section has a heading and one or more paragraphs. A section with no
 * paragraphs is hidden, so you can leave one empty until Derrick decides.
 *
 * {noticeHours} is replaced with the cancellation notice set in the admin
 * Settings tab, so the page always matches what the booking system allows.
 *
 * The waiver below is a plain-language starting draft. Derrick should read
 * it, and ideally have it checked by a lawyer or his insurance company.
 */
export type PolicySection = {
  id: string;
  heading: string;
  paragraphs: string[];
};

export const POLICIES: PolicySection[] = [
  {
    id: "payments",
    heading: "Payments",
    paragraphs: [
      "Packages are paid in full when you book, by credit or debit card, Apple Pay or Google Pay. Payments are processed by Stripe; your card details are never stored on this site.",
      "The Assessment & Evaluation is free, one per client; no payment is taken.",
    ],
  },
  {
    id: "refunds",
    heading: "Refunds",
    paragraphs: ["All sales are final. No refunds are issued on unused sessions."],
  },
  {
    id: "cancelling",
    heading: "Cancelling and rescheduling",
    paragraphs: [
      "You can cancel a session from your account up to {noticeHours} hours before it starts. The session goes back into your account so you can book another time.",
      "Within {noticeHours} hours of the start time, sessions can't be cancelled online. If something comes up, contact Derrick as soon as you can.",
      "A session you miss without cancelling counts as used.",
    ],
  },
  {
    id: "sessions",
    heading: "Unused sessions",
    paragraphs: [
      // e.g. "Package sessions must be used within 6 months of purchase."
    ],
  },
  {
    id: "waiver",
    heading: "Liability waiver",
    paragraphs: [
      "Basketball training is a physical activity and carries a risk of injury, including sprains, strains, broken bones and other injuries. By booking, the parent or guardian (or the athlete, if 18 or older) confirms that the athlete is in good health and able to take part, and accepts these risks.",
      "To the fullest extent allowed by law, you release Derrick Brown and Derrick Brown Basketball from liability for any injury, loss or damage that happens during or because of training, except where caused by gross negligence or willful misconduct.",
      "Tell Derrick before the session about any injury or medical condition that could affect training. In an emergency, Derrick may call emergency services on the athlete's behalf.",
    ],
  },
  {
    id: "media",
    heading: "Photos and video",
    paragraphs: [
      // e.g. "Derrick may film sessions for coaching feedback. Footage is only posted publicly with the parent's permission."
    ],
  },
];

/** Only the sections that have text. */
export const SHOWN_POLICIES = POLICIES.filter((p) => p.paragraphs.some((t) => t.trim() !== ""));
