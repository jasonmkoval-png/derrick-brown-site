import { Section, SectionHeading } from "@/components/ui/primitives";
import { directionsUrl } from "@/lib/format";
import type { Location } from "@/lib/types";

export function Locations({ locations }: { locations: Location[] }) {
  return (
    <Section id="locations" tone="night" labelledBy="locations-h">
      <SectionHeading
        id="locations-h"
        eyebrow="Locations"
        title={
          <>
            Where we <span className="text-gold">train</span>
          </>
        }
        intro="Sessions run at gyms across Boise and Meridian. Choose the one that works for you when you book."
      />
      <ul className="mt-14 grid gap-5 md:grid-cols-3">
        {locations.map((loc, i) => (
          <li key={loc.id} className="reveal group flex flex-col border border-line bg-slate p-7 transition-colors duration-300 hover:border-line-strong sm:p-8">
            <div className="flex items-center justify-between">
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-gold">{loc.city}</p>
              <p aria-hidden="true" className="font-display text-sm font-semibold text-fog">
                {String(i + 1).padStart(2, "0")}
              </p>
            </div>
            <h3 className="display mt-6 text-3xl">{loc.name}</h3>
            <address className="mt-4 flex-1 not-italic leading-relaxed text-mist">
              {loc.street}
              <br />
              {loc.city}, {loc.state} {loc.zip}
            </address>
            <a
              href={directionsUrl(loc)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-8 inline-flex items-center gap-2 self-start border-b border-gold/50 pb-1 text-xs font-semibold uppercase tracking-[0.16em] text-chalk transition-colors hover:border-gold hover:text-gold"
            >
              Get Directions
              <span className="sr-only"> to {loc.name} (opens Google Maps in a new tab)</span>
              <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.75">
                <path d="M5 3h8v8M13 3 3 13" />
              </svg>
            </a>
          </li>
        ))}
      </ul>
    </Section>
  );
}
