import Link from "next/link";
import { Section, SectionHeading } from "@/components/ui/primitives";
import { directionsUrl } from "@/lib/format";
import type { Location } from "@/lib/types";

export function Locations({ locations }: { locations: Location[] }) {
  return (
    <Section id="locations" tone="alt" labelledBy="locations-h">
      <SectionHeading
        id="locations-h"
        eyebrow="Locations"
        title="Where we train"
        intro="Sessions run at gyms across Boise, Meridian, and Kuna. Choose the one that works for you when you book."
      />
      <ul className="mt-12 grid gap-4 md:grid-cols-3">
        {locations.map((loc, i) => (
          <li key={loc.id} className="flex flex-col border border-line bg-canvas p-6 sm:p-8">
            <div className="flex items-center justify-between">
              <p className="text-sm text-fg-muted">{loc.city}</p>
              <p aria-hidden="true" className="num text-xs text-fg-subtle">
                {String(i + 1).padStart(2, "0")}
              </p>
            </div>
            <h3 className="display mt-6 text-3xl">{loc.name}</h3>
            <address className="mt-4 flex-1 not-italic leading-relaxed text-fg-muted">
              {loc.street}
              <br />
              {loc.city}, {loc.state} {loc.zip}
            </address>
            <a
              href={directionsUrl(loc)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-8 inline-flex items-center gap-2 self-start border-b border-line-strong pb-1 text-sm font-medium text-fg transition-colors duration-150 hover:border-fg"
            >
              Get directions
              <span className="sr-only"> to {loc.name} (opens Google Maps in a new tab)</span>
              <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M5 3h8v8M13 3 3 13" />
              </svg>
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-10 text-fg-muted">
        Want to train somewhere else, like your school gym?{" "}
        <Link
          href="/request-gym"
          className="font-medium text-fg underline decoration-line-strong underline-offset-4 transition-colors duration-150 hover:decoration-fg"
        >
          Request a different gym
        </Link>
      </p>
    </Section>
  );
}
