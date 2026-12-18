"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { forwardRef, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Alert, Spinner } from "@/components/ui/form";
import { formatPrice, fullAddress, isFree, perSessionLabel, sessionsLabel } from "@/lib/format";
import { createCheckoutSession, type CheckoutSessionResult } from "@/lib/payments";
import { formatLongDate, formatTimeRange } from "@/lib/time";
import type { Location, Package, Slot } from "@/lib/types";
import { bringingAnswer, normalizePhone, SKILL_LEVELS, type DetailsDraft } from "@/lib/validation";
import { clearDraft, type StepId } from "./state";
import { StepShell } from "./StepShell";

type Props = {
  pkg: Package;
  location: Location;
  slot: Slot;
  details: DetailsDraft;
  onEdit: (step: StepId) => void;
  /** Called just before the browser leaves for Stripe's payment page (or, when free, the confirmation page). */
  onLeaveForPayment: () => void;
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
  { pkg, location, slot, details, onEdit, onLeaveForPayment, onBack },
  ref,
) {
  const router = useRouter();
  const [paying, setPaying] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [agreeError, setAgreeError] = useState(false);
  const agreeRef = useRef<HTMLInputElement>(null);
  const [failure, setFailure] = useState<Extract<CheckoutSessionResult, { status: "error" }> | null>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const per = perSessionLabel(pkg);
  const free = isFree(pkg);
  // The "bringing anyone?" question isn't asked for the free assessment.
  const bringing = free ? { bringingOthers: null, bringingNote: "" } : bringingAnswer(details);

  const pay = async () => {
    if (!agreed) {
      setAgreeError(true);
      agreeRef.current?.focus();
      return;
    }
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
      agreedToPolicies: true,
      ...bringing,
    });

    if (result.status === "redirect") {
      // The slot is held; go to Stripe's secure payment page.
      onLeaveForPayment();
      window.location.assign(result.url);
      return;
    }
    if (result.status === "booked") {
      // Free assessment: already booked, no payment step.
      onLeaveForPayment();
      clearDraft();
      router.push(`/book/confirmation?booking=${encodeURIComponent(result.bookingId)}`);
      return;
    }
    setPaying(false);
    setFailure(result);
    requestAnimationFrame(() => errorRef.current?.focus());
  };

  return (
    <StepShell
      ref={ref}
      title={free ? "Review & book" : "Review & pay"}
      intro={free ? "Check everything below, then book your free assessment." : "Check everything below, then continue to payment."}
    >
      {failure && (
        <div ref={errorRef} tabIndex={-1} className="mb-8 focus:outline-none">
          <Alert
            title={
              failure.code === "SLOT_TAKEN"
                ? "That time is no longer available"
                : failure.code === "ALREADY_USED"
                  ? "You've already had your free assessment"
                  : failure.code === "RATE_LIMITED"
                    ? "Please wait a moment"
                    : free
                      ? "Booking didn't go through"
                      : "Payment didn't start"
            }
          >
            <p>{failure.message}</p>
            {failure.code === "SLOT_TAKEN" && (
              <Button size="sm" variant="secondary" className="mt-4" onClick={() => onEdit("time")}>
                Choose another time
              </Button>
            )}
            {failure.code === "ALREADY_USED" && (
              <Button size="sm" variant="secondary" className="mt-4" onClick={() => onEdit("package")}>
                See the packages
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
          {bringing.bringingOthers !== null && (
            <p className="mt-2 text-sm text-fg-muted">
              Bringing anyone to train: {bringing.bringingOthers ? "Yes" : "No"}
              {bringing.bringingNote && <> ({bringing.bringingNote})</>}
            </p>
          )}
        </Block>

        {free ? (
          <div className="pt-5">
            <div className="flex items-end justify-between">
              <span className="text-sm font-semibold uppercase tracking-[0.14em]">Total</span>
              <span className="text-right">
                <span className="block font-display text-5xl font-bold leading-none">Free</span>
                <span className="mt-1 block text-xs text-fg-subtle">No payment needed · one per client</span>
              </span>
            </div>
          </div>
        ) : (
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
        )}
      </div>

      <div className="mt-8">
        <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-fg">
          <input
            ref={agreeRef}
            type="checkbox"
            checked={agreed}
            onChange={(e) => {
              setAgreed(e.target.checked);
              if (e.target.checked) setAgreeError(false);
            }}
            aria-invalid={agreeError || undefined}
            aria-describedby={agreeError ? "agree-error" : undefined}
            className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
          />
          <span>
            I agree to the{" "}
            <Link href="/policies" target="_blank" className="underline underline-offset-4 hover:text-primary">
              booking policies and liability waiver
              <span className="sr-only"> (opens in a new tab)</span>
            </Link>
            .{!free && " All sales are final; no refunds are issued on unused sessions."}
          </span>
        </label>
        {agreeError && (
          <p id="agree-error" className="mt-2 text-sm text-danger">
            Please tick the box to agree to the policies before {free ? "booking" : "paying"}.
          </p>
        )}
      </div>

      <div className="mt-8 flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <Button variant="ghost" onClick={onBack} disabled={paying}>
          ← Back
        </Button>
        <Button size="lg" onClick={pay} disabled={paying} aria-describedby="pay-note">
          {paying ? (
            <>
              <Spinner /> {free ? "Booking…" : "Opening secure checkout…"}
            </>
          ) : free ? (
            <>Book free assessment</>
          ) : (
            <>Pay {formatPrice(pkg.priceCents)} + fees</>
          )}
        </Button>
      </div>
      <p id="pay-note" className="mt-4 text-xs text-fg-subtle sm:text-right">
        {free
          ? "No payment needed. Your session is booked as soon as you click."
          : "You\u2019ll pay on Stripe\u2019s secure checkout page. Your time is held for 30 minutes while you pay."}
      </p>
      <p className="sr-only" role="status" aria-live="polite">
        {paying ? (free ? "Booking" : "Opening secure checkout") : ""}
      </p>
    </StepShell>
  );
});
