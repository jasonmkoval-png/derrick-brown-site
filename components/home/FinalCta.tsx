import { ButtonLink } from "@/components/ui/Button";
import { BOOK_HREF } from "@/lib/site";

// Closing quote, shown large above the Book button.
// Blank for now: type the new quote between the quotes below and it will appear.
// While it's blank, the empty space is hidden so this section stays short.
// Previous quote: "Do your best, forget the rest"
const QUOTE = "";

export function FinalCta() {
  return (
    <section
      aria-labelledby={QUOTE ? "cta-h" : undefined}
      aria-label={QUOTE ? undefined : "Book a session"}
      className="on-dark border-t border-accent py-16 sm:py-20"
    >
      <div className="container-site text-center">
        <p className="eyebrow justify-center">The next step in your journey starts here</p>
        {QUOTE && (
          <h2 id="cta-h" className="display mx-auto mt-6 max-w-4xl text-5xl sm:text-7xl lg:text-8xl">
            {QUOTE}
          </h2>
        )}
        <div className={`${QUOTE ? "mt-10" : "mt-6"} flex justify-center`}>
          <ButtonLink href={BOOK_HREF} size="lg" arrow>
            Book a session
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
