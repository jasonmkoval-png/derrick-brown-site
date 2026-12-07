"use client";

import { forwardRef, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Alert, Spinner } from "@/components/ui/form";
import { formatPrice, fullAddress, perSessionLabel, sessionsLabel } from "@/lib/format";
import { createCheckoutSession, type CheckoutSessionResult } from "@/lib/payments";
import { formatLongDate, formatTimeRange } from "@/lib/time";
import type { Location, Package, Slot } from "@/lib/types";
import { normalizePhone, SKILL_LEVELS, type DetailsDraft } from "@/lib/validation";
import type { StepId } from "./state";
import { StepShell } from "./StepShell";

type Props = {
  pkg: Package;
  location: Location;
  slot: Slot;
  details: DetailsDraft;
  onEdit: (step: StepId) => void;
  onPaid: (bookingId: string) => void;
  onBack: () => void;
};

function Block({ title, step, onEdit, children }: { title: string; step: StepId; onEdit: Props["onEdit"]; children: ReactNode }) {
  return (
    <div className="border-b border-line py-5 first:pt-0">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-fg-subtle">{title}</h3>
        <button
          type="button"
          onClick={() => onEdit(step)}
          className="text-xs font-semibold uppercase tracking-[0.14em] text-fg-muted underline decoration-line-strong underline-offset-4 hover:text-primary"
        >
          Edit<span className="sr-only"> {title.toLowerCase()}</span>
        </button>
      </div>
      <div className="mt-2 text-fg">{children}</div>
    </div>
  );
}

const skillLabel = (v: string) => SKILL_LEVELS.find((s) => s.value === v)?.label.split(" — ")[0] ?? v;

export const ReviewStep = forwardRef<HTMLHeadingElement, Props>(function ReviewStep(
  { pkg, location, slot, details, onEdit, onPaid, onBack },
  ref,
) {
  const [paying, setPaying] = useState(false);
  const [failure, setFailure] = useState<Extract<CheckoutSessionResult, { status: "error" }> | null>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const per = perSessionLabel(pkg);

  const pay = async () => {
    setPaying(true);
    setFailure(null);
    const result = await createCheckoutSession({
      packageId: pkg.id,
      locationId: location.id,
      start: slot.start,
      customer: {
        name: details.parentName,
        email: details.email,
        phone: normalizePhone(details.phone) ?? details.phone,
      },
      athletes: details.athletes.map((a) => ({
        name: a.name,
        age: Number(a.age),
        skillLevel: a.skillLevel || "beginner",
      })),
      notes: details.notes,
    });

    if (result.status === "paid") {
      onPaid(result.bookingId);
      return;
    }
    if (result.status === "redirect") {
      // TODO: Stripe Checkout — the browser goes to Stripe's hosted page.
      window.location.assign(result.url);
      return;
    }
    setPaying(false);
    setFailure(result);
    requestAnimationFrame(() => errorRef.current?.focus());
  };

  return (
    <StepShell ref={ref} title="Review & pay" intro="Check everything below, then continue to payment.">
      {failure && (
        <div ref={errorRef} tabIndex={-1} className="mb-8 focus:outline-none">
          <Alert
            title={failure.code === "SLOT_TAKEN" ? "That time is no longer available" : failure.code === "DECLINED" ? "Payment declined" : "Payment didn't go through"}
          >
            <p>{failure.message}</p>
            {failure.code === "SLOT_TAKEN" && (
              <Button size="sm" variant="secondary" className="mt-4" onClick={() => onEdit("time")}>
                Choose another time
              </Button>
            )}
          </Alert>
        </div>
      )}

      <div className="border border-line bg-surface p-5 sm:p-7">
        <Block title="Package" step="package" onEdit={onEdit}>
          <p className="font-semibold">{pkg.name}</p>
          <p className="text-sm text-fg-muted">
            {sessionsLabel(pkg)} · {pkg.sessionMinutes} min each
          </p>
        </Block>
        <Block title="Location" step="location" onEdit={onEdit}>
          <p className="font-semibold">{location.name}</p>
          <p className="text-sm text-fg-muted">{fullAddress(location)}</p>
        </Block>
        <Block title="First session" step="time" onEdit={onEdit}>
          <p className="font-semibold">{formatLongDate(slot.start)}</p>
          <p className="text-sm text-fg-muted">{formatTimeRange(slot.start, slot.end)}</p>
          {pkg.sessions > 1 && (
            <p className="mt-2 text-sm text-fg-subtle">
              The other {pkg.sessions - 1} sessions are saved to your account to book later.
            </p>
          )}
        </Block>
        <Block title={details.athletes.length > 1 ? "Athletes" : "Athlete"} step="details" onEdit={onEdit}>
          <ul className="space-y-1">
            {details.athletes.map((a, i) => (
              <li key={i}>
                <span className="font-semibold">{a.name}</span>
                <span className="text-sm text-fg-muted">
                  {" "}
                  · Age {a.age} · {skillLabel(a.skillLevel)}
                </span>
              </li>
            ))}
          </ul>
        </Block>
        <Block title="Contact" step="details" onEdit={onEdit}>
          <p className="font-semibold">{details.parentName}</p>
          <p className="text-sm text-fg-muted">
            {details.email} · {normalizePhone(details.phone) ?? details.phone}
          </p>
          {details.notes.trim() && <p className="mt-2 whitespace-pre-line text-sm text-fg-muted">“{details.notes.trim()}”</p>}
        </Block>

        <div className="pt-5">
          <div className="flex items-baseline justify-between">
            <span className="text-fg-muted">{pkg.name}</span>
            <span className="font-semibold">{formatPrice(pkg.priceCents)}</span>
          </div>
          {per && <p className="mt-1 text-right text-xs text-fg-subtle">{per}</p>}
          <div className="mt-2 flex items-baseline justify-between text-sm">
            <span className="text-fg-muted">Fees</span>
            <span className="text-fg-muted">Fees calculated at checkout</span>
          </div>
          <div className="mt-5 flex items-end justify-between border-t border-line-strong pt-5">
            <span className="text-sm font-semibold uppercase tracking-[0.14em]">Total</span>
            <span className="text-right">
              <span className="block font-display text-5xl font-bold leading-none">{formatPrice(pkg.priceCents)}</span>
              <span className="mt-1 block text-xs text-fg-subtle">+ applicable fees</span>
            </span>
          </div>
        </div>
      </div>

      <div className="mt-10 flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <Button variant="ghost" onClick={onBack} disabled={paying}>
          ← Back
        </Button>
        <Button size="lg" onClick={pay} disabled={paying} aria-describedby="pay-note">
          {paying ? (
            <>
              <Spinner /> Processing…
            </>
          ) : (
            <>Pay {formatPrice(pkg.priceCents)} + fees</>
          )}
        </Button>
      </div>
      <p id="pay-note" className="mt-4 text-xs text-fg-subtle sm:text-right">
        {/* TODO: Stripe Checkout — replace this note once real payments are live. */}
        Test mode: no card is charged. Payments will be handled securely by Stripe.
      </p>
      <p className="sr-only" role="status" aria-live="polite">
        {paying ? "Processing payment" : ""}
      </p>
    </StepShell>
  );
});
