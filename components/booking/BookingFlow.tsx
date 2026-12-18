"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useReducer, useRef, useState } from "react";
import { Alert, Spinner } from "@/components/ui/form";
import { getLocations, getPackages } from "@/lib/data";
import { rememberEmail } from "@/lib/account-session";
import { isFree } from "@/lib/format";
import { useAsync, useDataVersion, useIsClient } from "@/lib/hooks";
import { DetailsStep } from "./DetailsStep";
import { OrderSummary } from "./OrderSummary";
import { ReviewStep } from "./ReviewStep";
import { canOpen, initialDraft, loadDraft, reducer, saveDraft, STEPS, type StepId } from "./state";
import { Stepper } from "./Stepper";
import { LocationStep, PackageStep } from "./steps";
import { TimeStep } from "./TimeStep";

export function BookingSkeleton() {
  return (
    <div role="status" className="flex items-center gap-3 border border-line bg-surface p-8 text-fg-muted">
      <Spinner /> Loading booking…
    </div>
  );
}

/** The draft lives in sessionStorage, so render only in the browser. */
export function BookingFlow() {
  const isClient = useIsClient();
  return isClient ? <Flow /> : <BookingSkeleton />;
}

function Flow() {
  const params = useSearchParams();
  const paramPackage = params.get("package");

  const [draft, dispatch] = useReducer(reducer, paramPackage, (pkgParam) => {
    const saved = loadDraft();
    if (pkgParam) return saved?.packageId === pkgParam ? saved : initialDraft(pkgParam);
    return saved ?? initialDraft();
  });

  // Arriving from a different package card while this page stayed open.
  const [lastParam, setLastParam] = useState(paramPackage);
  if (paramPackage !== lastParam) {
    setLastParam(paramPackage);
    if (paramPackage && paramPackage !== draft.packageId) dispatch({ type: "reset", packageId: paramPackage });
  }

  useEffect(() => saveDraft(draft), [draft]);

  const version = useDataVersion();
  const packages = useAsync(getPackages, []);
  const locations = useAsync(() => getLocations(), [version]);

  const pkg = packages.data?.find((p) => p.id === draft.packageId) ?? null;
  const location = locations.data?.find((l) => l.id === draft.locationId) ?? null;

  // If something earlier is missing (e.g. a bad ?package= link, or a gym was
  // deactivated), fall back to the furthest step that's still valid.
  const ready = !!packages.data && !!locations.data;
  const reachable = (s: StepId) => canOpen(s, draft, pkg) && (s === "package" || s === "location" || !!location);
  let step: StepId = draft.step;
  if (ready) {
    const order = STEPS.map((s) => s.id);
    for (let i = order.indexOf(step); i > 0 && !reachable(order[i]); i--) step = order[i - 1];
  }

  // Move focus to the new step's heading and bring it into view.
  const headingRef = useRef<HTMLHeadingElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    topRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  const go = (s: StepId) => dispatch({ type: "go", step: s });

  if (packages.error || locations.error) {
    return <Alert title="We couldn't load booking options">Please refresh the page and try again.</Alert>;
  }
  if (!ready) return <BookingSkeleton />;

  const paramInvalid = paramPackage && !packages.data!.some((p) => p.id === paramPackage);

  return (
    <div ref={topRef} className="scroll-mt-28">
      <Stepper current={step} canOpen={reachable} onGo={go} free={!!pkg && isFree(pkg)} />

      <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_22rem] lg:gap-14">
        <div className="min-w-0">
          {paramInvalid && step === "package" && (
            <div className="mb-8">
              <Alert tone="info" title="That package isn't available">
                Please choose one of the packages below.
              </Alert>
            </div>
          )}

          {step === "package" && (
            <PackageStep
              ref={headingRef}
              packages={packages.data!}
              selectedId={draft.packageId}
              onSelect={(p) => dispatch({ type: "package", pkg: p })}
            />
          )}

          {step === "location" && (
            <LocationStep
              ref={headingRef}
              locations={locations.data!}
              selectedId={draft.locationId}
              onSelect={(id) => dispatch({ type: "location", locationId: id })}
              onBack={() => go("package")}
            />
          )}

          {step === "time" && pkg && location && (
            <TimeStep
              // Remount when package/location change so old picks reset.
              key={`${pkg.id}:${location.id}`}
              ref={headingRef}
              pkg={pkg}
              location={location}
              selected={draft.slot}
              onSelect={(slot) => dispatch({ type: "slot", slot })}
              onChangeLocation={(id) => dispatch({ type: "location", locationId: id })}
              onBack={() => go("location")}
            />
          )}

          {step === "details" && pkg && (
            <DetailsStep
              ref={headingRef}
              pkg={pkg}
              value={draft.details}
              onChange={(details) => dispatch({ type: "details", details })}
              onContinue={() => go("review")}
              onBack={() => go("time")}
            />
          )}

          {step === "review" && pkg && location && draft.slot && (
            <ReviewStep
              ref={headingRef}
              pkg={pkg}
              location={location}
              slot={draft.slot}
              details={draft.details}
              onEdit={go}
              onBack={() => go("details")}
              onLeaveForPayment={() => {
                // Pre-fill this email on the /account sign-in form. The draft is
                // kept, so "Try again" after cancelling on Stripe restores it; the
                // confirmation page clears it once paid (a free booking clears it
                // straight away).
                rememberEmail(draft.details.email);
              }}
            />
          )}
        </div>

        <OrderSummary pkg={pkg} location={location} slot={draft.slot} athleteCount={draft.details.athletes.length} />
      </div>
    </div>
  );
}
