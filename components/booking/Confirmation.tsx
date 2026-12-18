"use client";

import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { ButtonLink, Button } from "@/components/ui/Button";
import { Alert, Spinner } from "@/components/ui/form";
import { getBooking } from "@/lib/data";
import { directionsUrl, fullAddress, minutesBetween, sessionsLabel } from "@/lib/format";
import { useAsync, useIsClient } from "@/lib/hooks";
import { downloadIcs } from "@/lib/ics";
import { formatLongDate, formatTimeRange } from "@/lib/time";
import { clearDraft } from "./state";

function Heading({ eyebrow, children }: { eyebrow: string; children: ReactNode }) {
  return (
    <div className="mb-10">
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="display mt-4 text-5xl sm:text-6xl">{children}</h1>
    </div>
  );
}

export function Confirmation() {
  const isClient = useIsClient();
  return isClient ? (
    <ConfirmationBody />
  ) : (
    <>
      <Heading eyebrow="Booking">Your booking</Heading>
      <Loading />
    </>
  );
}

function Loading({ text = "Loading your booking…" }: { text?: string }) {
  return (
    <div role="status" className="flex items-center gap-3 border border-line bg-surface p-8 text-fg-muted">
      <Spinner /> {text}
    </div>
  );
}

function ConfirmationBody() {
  const params = useSearchParams();
  const sessionId = params.get("session_id");
  // Stripe sends the customer here with ?session_id=cs_… after paying.
  if (sessionId) return <AfterStripe sessionId={sessionId} />;
  return <BookingDetails id={params.get("booking") ?? ""} />;
}

type CheckoutState =
  | { state: "paid"; bookingId: string | null; slotLost: boolean }
  | { state: "pending" }
  | { state: "released" }
  | { state: "not_found" };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Right after paying. Stripe's message to our server (the webhook) usually
 * arrives within seconds; until then the server asks Stripe directly. Check
 * every 2 seconds for up to about 30 seconds.
 */
function AfterStripe({ sessionId }: { sessionId: string }) {
  const result = useAsync(async (): Promise<CheckoutState> => {
    for (let i = 0; i < 15; i++) {
      try {
        const res = await fetch(`/api/checkout/status?session_id=${encodeURIComponent(sessionId)}`, { cache: "no-store" });
        const s = (await res.json()) as CheckoutState;
        if (s.state === "paid") {
          clearDraft(); // the booking form starts fresh next time
          return s;
        }
        if (s.state === "released" || s.state === "not_found") return s;
      } catch {
        // Network blip: try again.
      }
      await wait(2000);
    }
    return { state: "pending" };
  }, [sessionId]);

  const s = result.data;
  if (!s)
    return (
      <>
        <Heading eyebrow="Booking">Finishing up</Heading>
        <Loading text="Confirming your payment… this takes a few seconds." />
      </>
    );

  if (s.state === "paid" && s.bookingId && !s.slotLost) return <BookingDetails id={s.bookingId} />;

  if (s.state === "paid") {
    return (
      <div className="max-w-xl">
        <Heading eyebrow="Payment received">Thank you</Heading>
        <Alert tone="info" title="Your payment went through, but that time was taken">
          The time you picked was held for 30 minutes and was booked by someone else before your payment arrived.
          Your full package is saved in your account: sign in to choose a new time for your first session. Derrick
          will also reach out to help.
        </Alert>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/account">Book from my account</ButtonLink>
        </div>
      </div>
    );
  }

  if (s.state === "released") {
    return (
      <div className="max-w-xl">
        <Heading eyebrow="Booking">Not booked</Heading>
        <Alert tone="info" title="This payment page expired">
          The payment wasn&rsquo;t completed in time, so nothing was charged and the time was released. You can book
          again below.
        </Alert>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/book">Book a session</ButtonLink>
        </div>
      </div>
    );
  }

  if (s.state === "pending") {
    return (
      <div className="max-w-xl">
        <Heading eyebrow="Booking">Almost there</Heading>
        <Alert tone="info" title="Your payment is still being processed">
          This can take a minute. Your time stays held while it finishes. Refresh this page in a moment, or check your
          account.
        </Alert>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button onClick={() => window.location.reload()}>Refresh</Button>
          <ButtonLink href="/account" variant="secondary">
            My account
          </ButtonLink>
        </div>
      </div>
    );
  }

  return <BookingDetails id="" />;
}

function BookingDetails({ id }: { id: string }) {
  const state = useAsync(async () => {
    const detail = await getBooking(id);
    return { detail, remaining: detail?.creditsRemaining ?? 0 };
  }, [id]);

  if (state.loading)
    return (
      <>
        <Heading eyebrow="Booking">Your booking</Heading>
        <Loading />
      </>
    );

  const detail = state.data?.detail;
  if (!detail || state.error) {
    return (
      <div className="max-w-xl">
        <Heading eyebrow="Booking">Booking not found</Heading>
        <Alert tone="info" title="We couldn't find that booking">
          This link may be incomplete. Sign in to your account to see all your bookings.
        </Alert>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/account" variant="secondary">
            My account
          </ButtonLink>
          <ButtonLink href="/book">Book a session</ButtonLink>
        </div>
      </div>
    );
  }

  const { booking, package: pkg, location, athletes, customer } = detail;
  const remaining = state.data?.remaining ?? 0;
  const free = detail.amountCents === 0;

  const addToCalendar = () =>
    downloadIcs({
      uid: `${booking.id}@coach-derrick`,
      start: booking.start,
      end: booking.end,
      title: `Basketball training with Derrick Brown${pkg ? ` (${pkg.name})` : ""}`,
      location: location ? `${location.name}, ${fullAddress(location)}` : undefined,
      description: [
        athletes.length ? `Athlete${athletes.length > 1 ? "s" : ""}: ${athletes.map((a) => a.name).join(", ")}` : "",
        "Bring water, basketball shoes and your best effort.",
      ]
        .filter(Boolean)
        .join("\n"),
    });

  return (
    <>
      <Heading eyebrow="Booking confirmed">
        You&rsquo;re <span className="text-primary">booked</span>
      </Heading>
      <div className="grid gap-12 lg:grid-cols-[1fr_22rem] lg:gap-14">
        <div>
          <div role="status" className="flex items-center gap-4">
            <span aria-hidden="true" className="grid h-12 w-12 place-items-center bg-primary text-on-primary">
              <svg viewBox="0 0 16 16" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="m3 8.5 3 3 7-7" />
              </svg>
            </span>
            <p className="text-lg text-fg">
              {free ? "Your free assessment is booked. No payment needed." : "Payment received. Your first session is booked."}
              {customer && (
                <span className="block text-sm text-fg-muted">Confirmation details go to {customer.email}.</span>
              )}
            </p>
          </div>

          <div className="mt-10 border border-line bg-surface p-6 sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">First session</p>
            <p className="display mt-3 text-4xl">{formatLongDate(booking.start)}</p>
            <p className="mt-1 text-lg text-fg-muted">{formatTimeRange(booking.start, booking.end)}</p>

            <dl className="mt-8 grid gap-6 border-t border-line pt-6 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-[0.2em] text-fg-subtle">Location</dt>
                <dd className="mt-2">
                  <span className="font-semibold">{location?.name}</span>
                  {location && (
                    <>
                      <span className="block text-sm text-fg-muted">{fullAddress(location)}</span>
                      <a
                        href={directionsUrl(location)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-block text-xs font-semibold uppercase tracking-[0.14em] text-fg underline decoration-primary/50 underline-offset-4 hover:text-primary"
                      >
                        Get directions<span className="sr-only"> (opens Google Maps in a new tab)</span> ↗
                      </a>
                    </>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-[0.2em] text-fg-subtle">Package</dt>
                <dd className="mt-2">
                  <span className="font-semibold">{pkg?.name}</span>
                  {pkg && (
                    <span className="block text-sm text-fg-muted">
                      {sessionsLabel({ sessions: detail.purchaseSessions ?? pkg.sessions })} ·{" "}
                      {minutesBetween(booking.start, booking.end)} min each{free && " · Free"}
                    </span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-[0.2em] text-fg-subtle">
                  {athletes.length > 1 ? "Athletes" : "Athlete"}
                </dt>
                <dd className="mt-2 font-semibold">{athletes.map((a) => a.name).join(", ")}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-[0.2em] text-fg-subtle">Booking reference</dt>
                <dd className="mt-2 font-mono text-sm text-fg-muted">{booking.id.slice(-8).toUpperCase()}</dd>
              </div>
            </dl>

            <div className="mt-8 flex flex-col gap-3 border-t border-line pt-6 sm:flex-row">
              <Button onClick={addToCalendar}>Add to calendar (.ics)</Button>
              <ButtonLink href="/account" variant="secondary">
                View my account
              </ButtonLink>
            </div>
          </div>
        </div>

        <aside aria-labelledby="next-h" className="border border-line bg-canvas-alt p-7">
          <h2 id="next-h" className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">
            Next steps
          </h2>
          {/* TODO: Derrick to confirm these instructions. */}
          <ol className="mt-5 space-y-5">
            {remaining > 0 && (
              <li>
                <p className="font-semibold">
                  Book your other {remaining} {remaining === 1 ? "session" : "sessions"}
                </p>
                <p className="mt-1 text-sm text-fg-muted">
                  They&rsquo;re saved in your account. Sign in with {customer?.email ?? "your email"} to schedule them.
                </p>
              </li>
            )}
            <li>
              <p className="font-semibold">Come ready to work</p>
              <p className="mt-1 text-sm text-fg-muted">
                Please arrive 10 minutes early for your session.
              </p>
            </li>
            <li>
              <p className="font-semibold">Need to change something?</p>
              <p className="mt-1 text-sm text-fg-muted">
                You can cancel from your account up to the booking notice period before your session.
              </p>
            </li>
            <li>
              <p className="font-semibold">Keep working between sessions</p>
              <p className="mt-1 text-sm text-fg-muted">Use The Code: Virtual, Derrick&rsquo;s free virtual programs.</p>
            </li>
          </ol>
        </aside>
      </div>
    </>
  );
}
