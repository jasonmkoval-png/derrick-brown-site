"use client";

import { useId, useState, type ReactNode } from "react";
import { fullAddress, isFree, perSessionLabel, priceLabel, sessionsLabel } from "@/lib/format";
import { formatShortDate, formatTimeRange } from "@/lib/time";
import type { Location, Package, Slot } from "@/lib/types";

type Props = {
  pkg: Package | null;
  location: Location | null;
  slot: Slot | null;
  athleteCount: number;
};

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6rem_1fr] gap-3 py-3 text-sm">
      <dt className="text-fg-subtle">{label}</dt>
      <dd className="text-fg">{children}</dd>
    </div>
  );
}

function Details({ pkg, location, slot, athleteCount }: Props) {
  const per = pkg ? perSessionLabel(pkg) : null;
  return (
    <>
      <dl className="divide-y divide-line">
        <Row label="Package">
          {pkg ? (
            <>
              <span className="font-semibold">{pkg.name}</span>
              <span className="block text-fg-muted">
                {sessionsLabel(pkg)} · {pkg.sessionMinutes} min each
              </span>
            </>
          ) : (
            <span className="text-fg-subtle">Not chosen</span>
          )}
        </Row>
        <Row label="Athletes">{pkg ? athleteCount : <span className="text-fg-subtle">—</span>}</Row>
        <Row label="Location">
          {location ? (
            <>
              <span className="font-semibold">{location.name}</span>
              <span className="block text-fg-muted">{fullAddress(location)}</span>
            </>
          ) : (
            <span className="text-fg-subtle">Not chosen</span>
          )}
        </Row>
        <Row label="First session">
          {slot ? (
            <>
              <span className="font-semibold">{formatShortDate(slot.start)}</span>
              <span className="block text-fg-muted">{formatTimeRange(slot.start, slot.end)}</span>
            </>
          ) : (
            <span className="text-fg-subtle">Not chosen</span>
          )}
        </Row>
      </dl>
      {pkg && (
        <div className="mt-2 border-t border-line-strong pt-4">
          <div className="flex items-end justify-between">
            <span className="text-sm text-fg-muted">Total</span>
            <span className="font-display text-4xl font-bold leading-none">{priceLabel(pkg.priceCents)}</span>
          </div>
          <p className="mt-2 text-right text-xs text-fg-subtle">
            {isFree(pkg) ? "No payment needed" : `${per ? `${per} · ` : ""}+ applicable fees`}
          </p>
          {pkg.sessions > 1 && (
            <p className="mt-4 text-xs leading-relaxed text-fg-subtle">
              You book your first session now. The other {pkg.sessions - 1} stay in your account to schedule later.
            </p>
          )}
        </div>
      )}
    </>
  );
}

export function OrderSummary(props: Props) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const { pkg } = props;

  return (
    <>
      {/* Desktop sidebar */}
      <aside aria-label="Order summary" className="hidden lg:block">
        <div className="sticky top-28 border border-line bg-surface p-7">
          <h2 className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">Order summary</h2>
          <div className="mt-4">
            <Details {...props} />
          </div>
        </div>
      </aside>

      {/* Phones & tablets: collapsible bar pinned to the bottom */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line-strong bg-canvas/95 backdrop-blur-md lg:hidden">
        <div id={panelId} hidden={!open} className="max-h-[60dvh] overflow-y-auto border-b border-line">
          <div className="container-site py-5">
            <Details {...props} />
          </div>
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((v) => !v)}
          className="container-site flex h-16 items-center justify-between gap-4 text-left"
        >
          <span className="min-w-0">
            <span className="block text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-fg-subtle">
              {open ? "Hide summary" : "Order summary"}
            </span>
            <span className="block truncate text-sm font-semibold">{pkg ? pkg.name : "Choose a package"}</span>
          </span>
          <span className="flex shrink-0 items-center gap-3">
            {pkg && (
              <span className="text-right">
                <span className="block font-display text-2xl font-bold leading-none">{priceLabel(pkg.priceCents)}</span>
                {!isFree(pkg) && <span className="block text-[0.65rem] text-fg-subtle">+ fees</span>}
              </span>
            )}
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              className={`h-4 w-4 text-primary transition-transform duration-300 ${open ? "" : "rotate-180"}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="m3 6 5 5 5-5" />
            </svg>
          </span>
        </button>
      </div>
    </>
  );
}
