import { TestimonialCard } from "@/components/testimonials/TestimonialCard";
import { ButtonLink } from "@/components/ui/Button";
import { Section, SectionHeading } from "@/components/ui/primitives";
import { SHOWN_TESTIMONIALS } from "@/data/testimonials";

/** How many quotes the home page shows. The rest are on /testimonials. */
const HOME_LIMIT = 3;

/**
 * Testimonials on the home page: the first few quotes, then a button to the
 * full list. Edit the quotes in data/testimonials.ts. Hidden when there are none.
 */
export function Testimonials() {
  if (SHOWN_TESTIMONIALS.length === 0) return null;

  return (
    <Section id="testimonials" labelledBy="testimonials-h" tone="alt">
      <SectionHeading id="testimonials-h" eyebrow="Testimonials" title="What athletes and parents say" />

      <ul className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {SHOWN_TESTIMONIALS.slice(0, HOME_LIMIT).map((t, i) => (
          <li key={i} className="flex">
            <TestimonialCard t={t} />
          </li>
        ))}
      </ul>

      <div className="mt-12 flex justify-center">
        <ButtonLink href="/testimonials" variant="secondary" arrow>
          View all testimonials
        </ButtonLink>
      </div>
    </Section>
  );
}
