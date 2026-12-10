import Link from "next/link";
import { Section, SectionHeading } from "@/components/ui/primitives";
import { SHOWN_FAQS } from "@/data/faq";

/**
 * FAQ on the home page. Each question opens and closes on click (no
 * JavaScript needed). Edit the questions and answers in data/faq.ts.
 * Hidden when no question has an answer yet.
 */
export function Faq() {
  if (SHOWN_FAQS.length === 0) return null;

  return (
    <Section id="faq" labelledBy="faq-h">
      <div className="max-w-3xl">
        <SectionHeading id="faq-h" eyebrow="FAQ" title="Common questions" />

        <div className="mt-12 border-t border-line">
          {SHOWN_FAQS.map((f, i) => (
            <details key={i} className="group border-b border-line">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 text-lg font-medium text-fg [&::-webkit-details-marker]:hidden">
                {f.question}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 16 16"
                  className="h-4 w-4 shrink-0 text-fg-muted transition-transform duration-150 group-open:rotate-45"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path d="M8 2v12M2 8h12" />
                </svg>
              </summary>
              <div className="pb-6 pr-10 leading-relaxed text-fg-muted">
                <p>{f.answer}</p>
                {f.link && (
                  <Link
                    href={f.link.href}
                    className="mt-3 inline-block font-medium text-fg underline decoration-line-strong underline-offset-4 transition-colors duration-150 hover:decoration-fg"
                  >
                    {f.link.label}
                  </Link>
                )}
              </div>
            </details>
          ))}
        </div>
      </div>
    </Section>
  );
}
