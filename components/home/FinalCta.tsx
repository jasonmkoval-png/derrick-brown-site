import { ButtonLink } from "@/components/ui/Button";
import { BOOK_HREF } from "@/lib/site";

export function FinalCta() {
  return (
    <section aria-labelledby="cta-h" className="on-dark py-24 sm:py-32">
      <div className="container-site text-center">
        <p className="eyebrow justify-center">Your next rep starts here</p>
        <h2 id="cta-h" className="display mx-auto mt-6 max-w-4xl text-6xl sm:text-8xl lg:text-9xl">
          Do your best, forget the rest
        </h2>
        <div className="mt-12 flex justify-center">
          <ButtonLink href={BOOK_HREF} size="lg" arrow>
            Book a session
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
