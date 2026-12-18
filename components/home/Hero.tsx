import type { CSSProperties } from "react";
import Image from "next/image";
import { ButtonLink } from "@/components/ui/Button";
import { BOOK_HREF, CONTACT_HREF } from "@/lib/site";
import type { Location, Package } from "@/lib/types";
import trainingPhoto from "@/public/images/derrick-training.jpg";

/**
 * Hero: copy on the left, a training photo of Derrick on the right.
 * Props are still accepted from the page but no longer used here.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function Hero(_props: { featured?: Package; locations: Location[] }) {
  return (
    <section aria-labelledby="hero-h" className="flex min-h-dvh flex-col pt-16">
      <div className="container-site grid flex-1 items-center gap-12 py-12 lg:grid-cols-[1fr_1fr] lg:gap-16 lg:py-12">
        <div>
          <p className="eyebrow rise">Boise, Meridian &amp; Kuna, Idaho</p>
          <h1
            id="hero-h"
            className="display rise mt-6 text-balance text-6xl sm:text-8xl lg:text-7xl xl:text-8xl"
            style={{ "--delay": "40ms" } as CSSProperties}
          >
            Elevate your game.
          </h1>
          <p
            className="rise mt-8 max-w-md text-lg leading-relaxed text-fg-muted"
            style={{ "--delay": "80ms" } as CSSProperties}
          >
            In-person basketball skills training in Boise, Meridian and Kuna, for up to four athletes at a time.
          </p>
          <div
            className="rise mt-10 flex flex-col gap-3 sm:flex-row"
            style={{ "--delay": "120ms" } as CSSProperties}
          >
            <ButtonLink href={BOOK_HREF} size="lg" arrow>
              Book a session
            </ButtonLink>
            {/* Was "Explore virtual programs" (VIRTUAL_PROGRAMS_URL); switch back once the programs are finished. */}
            <ButtonLink href={CONTACT_HREF} external size="lg" variant="secondary">
              Contact
            </ButtonLink>
          </div>
        </div>

        <div
          className="on-dark rise relative h-[32rem] overflow-hidden sm:h-[40rem] lg:h-[min(44rem,calc(100dvh-10rem))]"
          style={{ "--delay": "160ms" } as CSSProperties}
        >
          <Image
            src={trainingPhoto}
            alt="Coach Derrick demonstrating a footwork drill between cones while an athlete watches"
            fill
            priority
            placeholder="blur"
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover object-[50%_35%]"
          />
        </div>
      </div>
    </section>
  );
}
