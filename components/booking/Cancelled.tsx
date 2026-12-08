"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/form";
import { useAsync, useIsClient } from "@/lib/hooks";

type CancelState = { state: "paid" | "released" | "not_found" | "pending" };

/**
 * Where Stripe sends the customer when they leave the payment page without
 * paying (its "back" link). Frees the held time right away and offers to
 * try again: the booking form still has everything they filled in.
 */
export function Cancelled() {
  const isClient = useIsClient();
  return isClient ? <CancelledBody /> : <Body releasing />;
}

function CancelledBody() {
  const router = useRouter();
  const sessionId = useSearchParams().get("session_id");
  const result = useAsync(async (): Promise<CancelState> => {
    if (!sessionId) return { state: "not_found" };
    const res = await fetch("/api/checkout/cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: sessionId }),
    });
    if (!res.ok && res.status !== 400) throw new Error("cancel failed");
    return (await res.json()) as CancelState;
  }, [sessionId]);

  // They actually paid (e.g. in another tab): show the confirmation instead.
  const paid = result.data?.state === "paid";
  useEffect(() => {
    if (paid && sessionId) router.replace(`/book/confirmation?session_id=${encodeURIComponent(sessionId)}`);
  }, [paid, sessionId, router]);

  return <Body releasing={result.loading || paid} failed={!!result.error} />;
}

function Body({ releasing, failed }: { releasing: boolean; failed?: boolean }) {
  return (
    <div className="max-w-xl">
      <p className="eyebrow">Payment cancelled</p>
      <h1 className="display mt-4 text-5xl sm:text-6xl">Not booked</h1>
      <div className="mt-8 border border-line bg-surface p-6 sm:p-8">
        {releasing ? (
          <p role="status" className="flex items-center gap-3 text-fg-muted">
            <Spinner /> Releasing your held time…
          </p>
        ) : (
          <>
            <p className="text-lg">
              You left the payment page, so <strong>your time was not booked</strong> and nothing was charged.
            </p>
            <p className="mt-3 text-fg-muted">
              {failed
                ? "The time you picked will open up again within 35 minutes. "
                : "The time you picked is open again. "}
              Your details are saved, so trying again only takes a moment.
            </p>
          </>
        )}
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href="/book">Try again</ButtonLink>
        <ButtonLink href="/" variant="secondary">
          Back to home
        </ButtonLink>
      </div>
    </div>
  );
}
