"use client";

import { useEffect, useRef, useState } from "react";
import { BringingQuestion } from "@/components/booking/BringingQuestion";
import { LocationStep } from "@/components/booking/steps";
import { StepShell } from "@/components/booking/StepShell";
import { TimeStep } from "@/components/booking/TimeStep";
import { Button } from "@/components/ui/Button";
import { Alert, Spinner } from "@/components/ui/form";
import { bookWithCredit, DataError, getLocations } from "@/lib/data";
import { fullAddress, isFree } from "@/lib/format";
import { useAsync, useDataVersion } from "@/lib/hooks";
import { formatLongDate, formatTimeRange } from "@/lib/time";
import type { Package, Slot } from "@/lib/types";
import { BRINGING_NOTE_MAX, bringingAnswer, type DetailsDraft } from "@/lib/validation";

type Step = "location" | "time" | "confirm";

/**
 * Book one of a purchase's remaining sessions: gym -> time -> confirm.
 * No payment: it uses a session credit.
 */
export function BookCreditFlow({
  customerId,
  purchaseId,
  pkg,
  sessionMinutes,
  remaining,
  defaultLocationId,
  onClose,
  onBooked,
}: {
  customerId: string;
  purchaseId: string;
  pkg: Package;
  /** Session length that was bought (may differ from the package's current length). */
  sessionMinutes: number;
  remaining: number;
  defaultLocationId?: string;
  onClose: () => void;
  onBooked: (slot: Slot) => void;
}) {
  const version = useDataVersion();
  const locations = useAsync(() => getLocations(), [version]);
  const [step, setStep] = useState<Step>("location");
  const [locationId, setLocationId] = useState<string | null>(defaultLocationId ?? null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [bringing, setBringing] = useState<Pick<DetailsDraft, "bringingOthers" | "bringingNote">>({
    bringingOthers: "",
    bringingNote: "",
  });
  const noteTooLong = bringing.bringingNote.length > BRINGING_NOTE_MAX;

  const headingRef = useRef<HTMLHeadingElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    boxRef.current?.scrollIntoView({ block: "start", behavior: "auto" });
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  const location = locations.data?.find((l) => l.id === locationId) ?? null;

  const confirm = async () => {
    if (!slot || !location || noteTooLong) return;
    setBusy(true);
    setError(null);
    try {
      await bookWithCredit({
        customerId,
        purchaseId,
        locationId: location.id,
        start: slot.start,
        // Not asked when rebooking the free assessment.
        ...(isFree(pkg) ? {} : bringingAnswer(bringing)),
      });
      onBooked(slot);
    } catch (err) {
      setError(err instanceof DataError ? err.message : "Something went wrong. Please try again.");
      setBusy(false);
      if (err instanceof DataError && err.code === "SLOT_TAKEN") {
        setSlot(null);
        setStep("time");
      }
    }
  };

  return (
    <div ref={boxRef} className="scroll-mt-28 border border-primary/50 bg-canvas-alt p-5 sm:p-8">
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Book a session</p>
          <p className="mt-1 text-sm text-fg-muted">
            {pkg.name} · {remaining} {remaining === 1 ? "session" : "sessions"} left · {sessionMinutes} min
          </p>
        </div>
        <Button size="sm" variant="ghost" onClick={onClose}>
          Close
        </Button>
      </div>

      {error && (
        <div className="mb-6">
          <Alert title="Couldn't book that time">{error}</Alert>
        </div>
      )}

      {!locations.data ? (
        <div role="status" className="flex items-center gap-3 text-fg-muted">
          <Spinner /> Loading…
        </div>
      ) : step === "location" ? (
        <LocationStep
          ref={headingRef}
          locations={locations.data}
          selectedId={locationId}
          onSelect={(id) => {
            if (id !== locationId) setSlot(null);
            setLocationId(id);
            setStep("time");
          }}
          onBack={onClose}
        />
      ) : step === "time" && location ? (
        <TimeStep
          key={location.id}
          ref={headingRef}
          pkg={pkg}
          sessionMinutes={sessionMinutes}
          location={location}
          selected={slot}
          onSelect={(s) => {
            setSlot(s);
            setError(null);
            setStep("confirm");
          }}
          onChangeLocation={(id) => {
            setLocationId(id);
            setSlot(null);
          }}
          onBack={() => setStep("location")}
        />
      ) : slot && location ? (
        <StepShell
          ref={headingRef}
          title="Confirm session"
          actions={
            <>
              <Button variant="ghost" onClick={() => setStep("time")} disabled={busy}>
                ← Back
              </Button>
              <Button onClick={confirm} disabled={busy}>
                {busy ? (
                  <>
                    <Spinner /> Booking…
                  </>
                ) : (
                  "Confirm booking"
                )}
              </Button>
            </>
          }
        >
          <div className="border border-line bg-surface p-5 sm:p-6">
            <p className="display text-3xl">{formatLongDate(slot.start)}</p>
            <p className="mt-1 text-fg-muted">{formatTimeRange(slot.start, slot.end)}</p>
            <p className="mt-4 font-semibold">{location.name}</p>
            <p className="text-sm text-fg-muted">{fullAddress(location)}</p>
            <p className="mt-4 text-sm text-fg-subtle">
              Uses 1 of your {remaining} remaining {remaining === 1 ? "session" : "sessions"}. No payment needed.
            </p>
          </div>
          {!isFree(pkg) && (
            <div className="mt-8">
              <BringingQuestion
                value={bringing}
                onChange={setBringing}
                error={noteTooLong ? `Keep this under ${BRINGING_NOTE_MAX} characters.` : undefined}
              />
            </div>
          )}
        </StepShell>
      ) : null}
    </div>
  );
}
