import { ButtonLink } from "@/components/ui/Button";
import { CourtArt } from "@/components/ui/CourtArt";
import { BOOK_HREF } from "@/lib/site";

export function FinalCta() {
  return (
    <section aria-labelledby="cta-h" className="relative isolate overflow-hidden border-t border-line bg-night py-24 sm:py-32">
      <CourtArt className="absolute left-1/2 top-0 -z-10 h-[40rem] w-[42rem] -translate-x-1/2 text-chalk/[0.05]" />
      <div className="container-site text-center">
        <p className="eyebrow justify-center">Your next rep starts here</p>
        <h2 id="cta-h" className="display reveal mx-auto mt-6 max-w-4xl text-6xl sm:text-8xl lg:text-9xl">
          Do your best, <span className="text-gold">forget the rest.</span>
        </h2>
        <div className="mt-12 flex justify-center">
          <ButtonLink href={BOOK_HREF} size="lg" arrow>
            Book a Session
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
