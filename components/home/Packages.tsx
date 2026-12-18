import { PackageCard } from "@/components/packages/PackageCard";
import { Section, SectionHeading } from "@/components/ui/primitives";
import type { Package } from "@/lib/types";

export function Packages({ packages }: { packages: Package[] }) {
  return (
    <Section id="packages" tone="alt" labelledBy="packages-h">
      <SectionHeading
        id="packages-h"
        eyebrow="Packages"
        title="Choose your package"
        intro="New to training with Derrick? Start with a free Assessment & Evaluation. Players get better training together, so bring teammates at no extra cost. Ready for consistent work? The Light Package is the recommended place to start."
      />
      <div className="mt-12 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {packages.map((pkg) => (
          <PackageCard key={pkg.id} pkg={pkg} />
        ))}
      </div>
      <p className="mt-8 text-sm text-fg-subtle">
        All prices are per package, in US dollars, plus applicable fees. Teammates train at no extra cost.
        The Assessment is free, one per client. Book your first session at checkout; schedule the rest from
        your account whenever it suits you.
      </p>
    </Section>
  );
}
