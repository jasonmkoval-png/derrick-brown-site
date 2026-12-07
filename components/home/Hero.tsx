import type { CSSProperties } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { bookHrefFor } from "@/components/packages/PackageCard";
import { formatPrice, perSessionLabel, sessionsLabel } from "@/lib/format";
import { BOOK_HREF, VIRTUAL_PROGRAMS_URL } from "@/lib/site";
import type { Location, Package } from "@/lib/types";
import { SessionCourt } from "./SessionCourt";

const PILLARS = ["Feet", "Hands", "Mind"];

/**
 * Hero: copy on the left, a black court panel on the right with the
 * recommended package as a real booking card on its lower edge.
 * TODO: a wide training photo of Derrick could later replace the court drawing.
 */
export function Hero({ featured, locations }: { featured?: Package; locations: Location[] }) {
  return (
    <section aria-labelledby="hero-h" className="flex min-h-dvh flex-col pt-16">
      <div className="container-site grid flex-1 items-center gap-12 py-12 lg:grid-cols-[1fr_1fr] lg:gap-16 lg:py-12">
        <div>
          <p className="eyebrow rise">Boise &amp; Meridian, Idaho</p>
          <h1
            id="hero-h"
            className="display rise mt-6 text-balance text-6xl sm:text-8xl lg:text-7xl xl:text-8xl"
            style={{ "--delay": "40ms" } as CSSProperties}
          >
            Build your game from the ground up
          </h1>
          <p
            className="rise mt-8 max-w-md text-lg leading-relaxed text-fg-muted"
            style={{ "--delay": "80ms" } as CSSProperties}
          >
            In-person basketball skills training in Boise and Meridian, one-on-one or in small groups.
          </p>
          <div
            className="rise mt-10 flex flex-col gap-3 sm:flex-row"
            style={{ "--delay": "120ms" } as CSSProperties}
          >
            <ButtonLink href={BOOK_HREF} size="lg" arrow>
              Book a session
            </ButtonLink>
            <ButtonLink href={VIRTUAL_PROGRAMS_URL} external size="lg" variant="secondary">
              Explore virtual programs
            </ButtonLink>
          </div>
        </div>

        <div
          className="on-dark rise relative h-[32rem] overflow-hidden sm:h-[40rem] lg:h-[min(44rem,calc(100dvh-10rem))]"
          style={{ "--delay": "160ms" } as CSSProperties}
        >
          <SessionCourt className="absolute inset-0 h-full w-full" />
          {featured && <BookingCard pkg={featured} locations={locations} />}
        </div>
      </div>

      <div className="border-t border-line">
        <ul
          aria-label="Training pillars"
          className="container-site flex h-14 items-center gap-8 text-sm text-fg-muted"
        >
          {PILLARS.map((p, i) => (
            <li key={p} className="flex items-center gap-3">
              <span className="num text-xs text-fg-subtle">{String(i + 1).padStart(2, "0")}</span>
              {p}
            </li>
          ))}
          <li className="ml-auto hidden font-medium text-fg md:block">Get better, not perfect</li>
        </ul>
      </div>
    </section>
  );
}

function BookingCard({ pkg, locations }: { pkg: Package; locations: Location[] }) {
  const perSession = perSessionLabel(pkg);
  return (
    <div className="on-light absolute inset-x-4 bottom-4 p-5 shadow-[0_8px_24px_rgb(0_0_0/0.24)] sm:inset-x-auto sm:bottom-6 sm:left-6 sm:w-80 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium">{pkg.name}</p>
        {pkg.badge && <p className="text-xs text-fg-subtle">{pkg.badge}</p>}
      </div>
      <p className="mt-3 flex items-baseline gap-2">
        <span className="font-display text-5xl font-semibold leading-none tabular-nums">{formatPrice(pkg.priceCents)}</span>
        {perSession && <span className="text-sm text-fg-muted">{perSession.replace("/ea", " per session")}</span>}
      </p>
      <p className="mt-2 text-sm text-fg-muted">
        {sessionsLabel(pkg)} · {pkg.sessionMinutes} min each
      </p>
      <p className="mt-4 border-t border-line pt-4 text-sm text-fg-muted">
        {locations.length} gyms in Boise and Meridian
      </p>
      <ButtonLink href={bookHrefFor(pkg)} arrow className="mt-5 w-full">
        <span>
          Book this package<span className="sr-only">: {pkg.name}</span>
        </span>
      </ButtonLink>
    </div>
  );
}
