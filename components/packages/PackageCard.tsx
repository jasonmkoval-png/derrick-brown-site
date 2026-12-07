import { ButtonLink } from "@/components/ui/Button";
import { Badge } from "@/components/ui/primitives";
import { athletesLabel, formatPrice, perSessionLabel, sessionsLabel } from "@/lib/format";
import type { Package } from "@/lib/types";

export function bookHrefFor(pkg: Pick<Package, "id">) {
  return `/book?package=${encodeURIComponent(pkg.id)}`;
}

export function PackageCard({ pkg }: { pkg: Package }) {
  const perSession = perSessionLabel(pkg);
  const headingId = `pkg-${pkg.id}`;

  return (
    <article
      aria-labelledby={headingId}
      className={`reveal relative flex h-full flex-col border p-7 transition-colors duration-300 sm:p-8 ${
        pkg.highlight
          ? "border-gold/70 bg-[linear-gradient(180deg,#1c1a14_0%,#121821_55%)] shadow-[0_30px_80px_-40px_rgb(227_188_116/0.45)]"
          : "border-line bg-slate hover:border-line-strong"
      }`}
    >
      {pkg.highlight && (
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] bg-gold" />
      )}

      <div className="flex min-h-7 items-start justify-between gap-3">
        <p className="whitespace-nowrap text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-fog">
          {athletesLabel(pkg)}
        </p>
        {pkg.badge && <Badge>{pkg.badge}</Badge>}
      </div>

      <h3 id={headingId} className="display mt-5 text-[2.1rem]">
        {pkg.name}
      </h3>

      <div className="mt-6 flex items-end gap-3">
        <p className="font-display text-6xl font-bold leading-none tracking-tight">
          {formatPrice(pkg.priceCents)}
        </p>
        {perSession && (
          <p className="pb-1 text-sm font-semibold text-gold">{perSession}</p>
        )}
      </div>
      <p className="mt-2 text-xs text-fog">+ applicable fees</p>

      <dl className="mt-7 grid grid-cols-2 border-y border-line py-4 text-sm">
        <div>
          <dt className="sr-only">Sessions</dt>
          <dd className="font-semibold">{sessionsLabel(pkg)}</dd>
        </div>
        <div className="border-l border-line pl-4">
          <dt className="sr-only">Session length</dt>
          <dd className="font-semibold">{pkg.sessionMinutes} min each</dd>
        </div>
      </dl>

      <p className="mt-6 flex-1 leading-relaxed text-mist">{pkg.description}</p>
      {pkg.note && (
        <p className="mt-4 text-sm font-medium text-chalk">
          <span aria-hidden="true" className="mr-2 text-gold">—</span>
          {pkg.note}
        </p>
      )}

      <ButtonLink
        href={bookHrefFor(pkg)}
        variant={pkg.highlight ? "primary" : "secondary"}
        arrow
        className="mt-8 w-full"
      >
        {/* Screen readers hear the visible words plus which package. */}
        <span>
          Book / Purchase<span className="sr-only"> the {pkg.name}</span>
        </span>
      </ButtonLink>
    </article>
  );
}
