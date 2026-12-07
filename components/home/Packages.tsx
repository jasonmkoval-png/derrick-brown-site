import { PackageCard } from "@/components/packages/PackageCard";
import { Section, SectionHeading } from "@/components/ui/primitives";
import type { Package } from "@/lib/types";

export function Packages({ packages }: { packages: Package[] }) {
  return (
    <Section id="packages" tone="night" labelledBy="packages-h">
      <SectionHeading
        id="packages-h"
        eyebrow="Packages"
        title={
          <>
            Choose your <span className="text-gold">package</span>
          </>
        }
        intro="New to training with Derrick? Start with an Assessment. Ready for consistent work? The Light Package is the recommended place to start."
      />
      <div className="mt-14 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {packages.map((pkg) => (
          <PackageCard key={pkg.id} pkg={pkg} />
        ))}
      </div>
      <p className="mt-8 text-sm text-fog">
        All prices are per package, in US dollars, plus applicable fees. Book your first session at
        checkout; schedule the rest from your account whenever it suits you.
      </p>
    </Section>
  );
}
