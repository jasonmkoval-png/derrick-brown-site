/**
 * FAQ shown on the home page (and linked in the header as "FAQ").
 *
 * To add an answer, type it between the quotes after `answer:`.
 * A question with an empty answer ("") is hidden on the site, so you can
 * leave the ones Derrick hasn't answered yet. Delete a whole { ... } block
 * to remove a question for good, or copy one to add a new question.
 */
export type Faq = {
  question: string;
  answer: string;
  /** Optional link shown after the answer. */
  link?: { href: string; label: string };
};

export const FAQS: Faq[] = [
  {
    question: "What ages and levels do you train?",
    answer: "",
  },
  {
    question: "What should I bring to sessions?",
    answer: "",
  },
  {
    question: "Can parents watch?",
    answer: "",
  },
  {
    question: "How long is a session?",
    answer: "Every session is 60 minutes, including the free Assessment & Evaluation.",
  },
  {
    question: "Can my child bring teammates?",
    answer:
      "Yes. Players get better training together, so teammates can join at no extra cost. Let Derrick know on the booking form.",
  },
  {
    question: "How often should my child train to see results?",
    answer: "",
  },
  {
    question: "Do players need a gym membership to train at any of the gyms?",
    answer: "",
  },
  {
    question: "Can you come to our gym and train there?",
    answer: "",
    link: { href: "/request-gym", label: "Request a different gym" },
  },
  {
    question: "What payment methods do you take?",
    answer:
      "All major credit and debit cards, plus Apple Pay and Google Pay. Payments go through Stripe's secure checkout, so your card details are never stored on this site.",
  },
  {
    question: "Can I get a refund for my sessions?",
    answer: "All sales are final. No refunds are issued on unused sessions.",
  },
];

/** Only the questions that have an answer. */
export const SHOWN_FAQS = FAQS.filter((f) => f.answer.trim() !== "");
