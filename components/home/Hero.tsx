import type { CSSProperties } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { CourtArt } from "@/components/ui/CourtArt";
import { BOOK_HREF, VIRTUAL_PROGRAMS_URL } from "@/lib/site";

const PILLARS = ["Feet", "Hands", "Mind"];

export function Hero() {
  return (
    <section
      aria-labelledby="hero-h"
      className="relative isolate flex min-h-[94dvh] flex-col justify-end overflow-hidden pt-32 sm:justify-center"
    >
      {/* TODO: replace with Derrick's photos — e.g. a wide, dark training shot behind the headline. */}
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_72%_18%,#1b2534_0%,#07090c_62%)]" />
      <CourtArt className="absolute -right-24 top-24 -z-10 h-[38rem] w-[40rem] text-chalk/[0.07] sm:-right-10 lg:right-0 lg:h-[46rem] lg:w-[48rem]" />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-48 bg-gradient-to-t from-ink to-transparent" />

      <div className="container-site pb-16 sm:pb-24">
        <p className="eyebrow rise">Boise &amp; Meridian, Idaho</p>
        <h1
          id="hero-h"
          className="display rise mt-6 max-w-4xl text-[3.6rem] sm:text-8xl lg:text-[8.5rem]"
          style={{ "--delay": "80ms" } as CSSProperties}
        >
          Build your game <span className="text-gold">from the ground up</span>
        </h1>
        <p
          className="rise mt-7 max-w-xl text-lg leading-relaxed text-mist sm:text-xl"
          style={{ "--delay": "160ms" } as CSSProperties}
        >
          In-person basketball skills training in Boise and Meridian, one-on-one or in small groups.
        </p>
        <div
          className="rise mt-10 flex flex-col gap-3 sm:flex-row sm:gap-4"
          style={{ "--delay": "240ms" } as CSSProperties}
        >
          <ButtonLink href={BOOK_HREF} size="lg" arrow>
            Book a Session
          </ButtonLink>
          <ButtonLink href={VIRTUAL_PROGRAMS_URL} external size="lg" variant="secondary">
            Explore Virtual Programs
          </ButtonLink>
        </div>
      </div>

      <div className="border-t border-line">
        <ul
          aria-label="Training pillars"
          className="container-site flex items-center gap-6 py-5 text-xs font-semibold uppercase tracking-[0.24em] text-fog sm:gap-10"
        >
          {PILLARS.map((p, i) => (
            <li key={p} className="flex items-center gap-6 sm:gap-10">
              {i > 0 && <span aria-hidden="true" className="h-1 w-1 rotate-45 bg-gold" />}
              {p}
            </li>
          ))}
          <li className="ml-auto hidden text-gold md:block">Get Better, Not Perfect</li>
        </ul>
      </div>
    </section>
  );
}
