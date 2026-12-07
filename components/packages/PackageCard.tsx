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
      className={`relative flex h-full flex-col border p-6 sm:p-8 ${
        pkg.highlight ? "on-dark border-transparent" : "border-line bg-canvas"
      }`}
    >
      <div className="flex min-h-7 items-start justify-between gap-3">
        <p className="whitespace-nowrap text-sm text-fg-subtle">
          {athletesLabel(pkg)}
        </p>
        {pkg.badge && <Badge>{pkg.badge}</Badge>}
      </div>

      <h3 id={headingId} className="display mt-4 text-3xl">
        {pkg.name}
      </h3>

      <div className="mt-6 flex items-baseline gap-3">
        <p className="font-display text-6xl font-semibold leading-none tabular-nums">
          {formatPrice(pkg.priceCents)}
        </p>
        {perSession && (
          <p className="text-sm text-fg-muted">{perSession}</p>
        )}
      </div>
      <p className="mt-2 text-xs text-fg-subtle">+ applicable fees</p>

      <dl className="mt-6 grid grid-cols-2 border-y border-line py-4 text-sm">
        <div>
          <dt className="sr-only">Sessions</dt>
          <dd className="font-medium">{sessionsLabel(pkg)}</dd>
        </div>
        <div className="border-l border-line pl-4">
          <dt className="sr-only">Session length</dt>
          <dd className="font-medium">{pkg.sessionMinutes} min each</dd>
        </div>
      </dl>

      <p className="mt-6 flex-1 leading-relaxed text-fg-muted">{pkg.description}</p>
      {pkg.note && (
        <p className="mt-4 text-sm font-medium text-fg">
          <span aria-hidden="true" className="mr-2 text-fg-subtle">—</span>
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
          Book / purchase<span className="sr-only"> the {pkg.name}</span>
        </span>
      </ButtonLink>
    </article>
  );
}
