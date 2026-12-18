"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Alert, Field, Spinner, TextInput } from "@/components/ui/form";
import { PaymentStatus } from "@/components/ui/PaymentStatus";
import { sendSignInLink, useAccountEmail, useRememberedEmail } from "@/lib/account-session";
import { signOut, useAuth } from "@/lib/auth";
import {
  cancelBooking,
  DataError,
  getAccountByEmail,
  getSettings,
  type BookingDetail,
  type PurchaseSummary,
} from "@/lib/data";
import { directionsUrl, fullAddress } from "@/lib/format";
import { useAsync, useDataVersion, useIsClient } from "@/lib/hooks";
import { downloadIcs } from "@/lib/ics";
import { formatLongDate, formatShortDate, formatTime, formatTimeRange } from "@/lib/time";
import type { Slot } from "@/lib/types";
import { SKILL_LEVELS } from "@/lib/validation";
import { BookCreditFlow } from "./BookCreditFlow";

export function AccountApp() {
  const isClient = useIsClient();
  const { ready } = useAuth();
  const email = useAccountEmail();
  if (!isClient || !ready) return <Loading />;
  return email ? <Account email={email} /> : <SignIn />;
}

function Loading({ label = "Loading your account…" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-3 border border-line bg-surface p-8 text-fg-muted">
      <Spinner /> {label}
    </div>
  );
}

// ---------------------------------------------------------------- sign in

/** Message from Supabase when a sign-in link fails (e.g. expired), read from the URL. */
function linkErrorFromUrl(): string | undefined {
  const params = new URLSearchParams(window.location.hash.slice(1) || window.location.search.slice(1));
  if (!params.get("error") && !params.get("error_description")) return undefined;
  return "That sign-in link has expired or was already used. Enter your email to get a new one.";
}

function SignIn() {
  const remembered = useRememberedEmail();
  const [email, setEmail] = useState(remembered ?? "");
  const [error, setError] = useState<string | undefined>(linkErrorFromUrl);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Tidy the address bar after showing a failed-link message.
  useEffect(() => {
    if (window.location.hash.includes("error")) history.replaceState(null, "", window.location.pathname);
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError("Enter the email you used when booking, like name@example.com.");
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      await sendSignInLink(email);
      setSentTo(email.trim().toLowerCase());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_1fr]">
      {sentTo ? (
        <div className="border border-line bg-surface p-6 sm:p-8">
          <h2 className="font-display text-3xl font-bold uppercase tracking-wide">Check your email</h2>
          <p className="mt-3 text-fg-muted">
            We sent a sign-in link to <span className="font-semibold text-fg">{sentTo}</span>. Open it on the
            device where you want to see your account. The link works once and expires after an hour.
          </p>
          <p className="mt-5 text-sm text-fg-subtle">Not there? Check your spam folder.</p>
          <Button variant="secondary" size="sm" className="mt-6" onClick={() => setSentTo(null)}>
            Use a different email
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="border border-line bg-surface p-6 sm:p-8">
          <h2 className="font-display text-3xl font-bold uppercase tracking-wide">Sign in</h2>
          <p className="mt-2 text-fg-muted">
            See your remaining sessions and upcoming bookings. We&rsquo;ll email you a link to sign in. No password
            needed.
          </p>
          <Field id="acct-email" label="Email used at booking" error={error} className="mt-6">
            {(a) => (
              <TextInput
                {...a}
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                invalid={!!error}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(undefined);
                }}
              />
            )}
          </Field>
          <Button type="submit" arrow className="mt-6 w-full sm:w-auto" disabled={busy}>
            {busy ? "Sending…" : "Email me a sign-in link"}
          </Button>
        </form>
      )}
      <div className="flex flex-col justify-center">
        <p className="eyebrow">New here?</p>
        <p className="display mt-4 text-4xl">Your account is created when you book.</p>
        <p className="mt-4 max-w-md text-fg-muted">
          Buy a package and book your first session. The rest are saved here to schedule anytime.
        </p>
        <ButtonLink href="/book" arrow className="mt-8 self-start">
          Book a session
        </ButtonLink>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- account

function Account({ email }: { email: string }) {
  const version = useDataVersion();
  const state = useAsync(
    async () => ({ account: await getAccountByEmail(email), settings: await getSettings() }),
    [email, version],
  );
  const [booking, setBooking] = useState<string | null>(null); // purchase id being booked
  const [notice, setNotice] = useState<string | null>(null);
  const noticeRef = useRef<HTMLDivElement>(null);

  if (state.error) return <Alert title="We couldn't load your account">Please refresh the page and try again.</Alert>;
  if (!state.data) return <Loading />;

  const { account, settings } = state.data;
  if (!account) {
    return (
      <div className="max-w-xl">
        <Alert tone="info" title={`No bookings found for ${email}`}>
          You&rsquo;re signed in, but there are no bookings under this email. If you booked with a different email,
          sign out and sign in with that one.
        </Alert>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => void signOut()}>
            Sign out
          </Button>
          <ButtonLink href="/book">Book a session</ButtonLink>
        </div>
      </div>
    );
  }

  const { customer, purchases, upcoming, past, athletes, creditsRemaining } = account;
  const withCredits = purchases.filter((p) => p.creditsRemaining > 0);
  const hasPending = purchases.some((p) => p.purchase.status === "pending");
  const lastLocationId = upcoming[0]?.booking.locationId ?? past[0]?.booking.locationId;

  const showNotice = (text: string) => {
    setNotice(text);
    requestAnimationFrame(() => noticeRef.current?.focus());
  };

  return (
    <div className="space-y-12">
      {/* Greeting + stats */}
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-fg-muted">Signed in as {customer.email}</p>
          <p className="display mt-2 text-4xl sm:text-5xl">Welcome back, {customer.name.split(" ")[0]}</p>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          className="self-start text-xs font-semibold uppercase tracking-[0.14em] text-fg-subtle underline underline-offset-4 hover:text-fg-muted md:self-auto"
        >
          Sign out
        </button>
      </div>

      <dl className="grid grid-cols-2 gap-px border border-line bg-line md:grid-cols-3">
        <div className="bg-surface p-5 sm:p-6">
          <dt className="text-xs font-semibold uppercase tracking-[0.2em] text-fg-subtle">Sessions left</dt>
          <dd className="mt-2 font-display text-5xl font-bold text-primary">{creditsRemaining}</dd>
        </div>
        <div className="bg-surface p-5 sm:p-6">
          <dt className="text-xs font-semibold uppercase tracking-[0.2em] text-fg-subtle">Upcoming</dt>
          <dd className="mt-2 font-display text-5xl font-bold">{upcoming.length}</dd>
        </div>
        <div className="col-span-2 bg-surface p-5 sm:p-6 md:col-span-1">
          <dt className="text-xs font-semibold uppercase tracking-[0.2em] text-fg-subtle">
            {athletes.length > 1 ? "Athletes" : "Athlete"}
          </dt>
          <dd className="mt-2 text-sm">
            {athletes.map((a) => (
              <span key={a.id} className="block">
                <span className="font-semibold">{a.name}</span>
                <span className="text-fg-muted">
                  {" "}
                  · {a.age} · {SKILL_LEVELS.find((s) => s.value === a.skillLevel)?.label.split(" — ")[0]}
                </span>
              </span>
            ))}
          </dd>
        </div>
      </dl>

      {notice && (
        <div ref={noticeRef} tabIndex={-1} className="focus:outline-none">
          <Alert tone="success" title={notice} />
        </div>
      )}

      {/* Packages & credits */}
      <section aria-labelledby="pk-h">
        <h2 id="pk-h" className="font-display text-3xl font-bold uppercase tracking-wide">
          Your packages
        </h2>
        {withCredits.length === 0 && !hasPending && (
          <p className="mt-3 text-fg-muted">
            You&rsquo;ve used all your sessions.{" "}
            <Link href="/#packages" className="text-primary underline underline-offset-4">
              Choose a new package
            </Link>{" "}
            to keep training.
          </p>
        )}
        <ul className="mt-6 space-y-4">
          {purchases.map((p) => (
            <li key={p.purchase.id}>
              <PurchaseCard
                summary={p}
                onBook={() => {
                  setBooking(p.purchase.id);
                  setNotice(null);
                }}
                disabled={!!booking}
              />
              {booking === p.purchase.id && p.package && (
                <div className="mt-4">
                  <BookCreditFlow
                    customerId={customer.id}
                    purchaseId={p.purchase.id}
                    pkg={p.package}
                    sessionMinutes={p.purchase.sessionMinutes}
                    remaining={p.creditsRemaining}
                    defaultLocationId={lastLocationId}
                    onClose={() => setBooking(null)}
                    onBooked={(slot: Slot) => {
                      setBooking(null);
                      showNotice(`Booked: ${formatShortDate(slot.start)}, ${formatTimeRange(slot.start, slot.end)}`);
                    }}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      {/* Upcoming */}
      <section aria-labelledby="up-h">
        <h2 id="up-h" className="font-display text-3xl font-bold uppercase tracking-wide">
          Upcoming sessions
        </h2>
        {upcoming.length === 0 ? (
          <p className="mt-4 border border-dashed border-line-strong p-5 text-fg-muted">
            No sessions booked.
            {withCredits.length > 0 && " Use “Book a session” on a package above to schedule one."}
          </p>
        ) : (
          <ul className="mt-6 space-y-3">
            {upcoming.map((d) => (
              <UpcomingRow
                key={d.booking.id}
                detail={d}
                noticeHours={settings.minNoticeHours}
                onCancelled={() => showNotice("Session cancelled. The session is back in your account to book again.")}
              />
            ))}
          </ul>
        )}
      </section>

      {/* Past */}
      {past.length > 0 && (
        <section aria-labelledby="past-h">
          <details className="group">
            <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
              <h2
                id="past-h"
                className="inline font-display text-2xl font-bold uppercase tracking-wide text-fg-muted group-open:text-fg"
              >
                Past sessions ({past.length})
              </h2>
              <span
                aria-hidden="true"
                className="ml-2 inline-block text-primary transition-transform group-open:rotate-90"
              >
                ›
              </span>
            </summary>
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {past.map((d) => (
                <li key={d.booking.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                  <span className="font-semibold">{formatShortDate(d.booking.start)}</span>
                  <span className="text-fg-muted">
                    {formatTimeRange(d.booking.start, d.booking.end)} · {d.location?.name}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        </section>
      )}
    </div>
  );
}

function PurchaseCard({
  summary,
  onBook,
  disabled,
}: {
  summary: PurchaseSummary;
  onBook: () => void;
  disabled: boolean;
}) {
  const { purchase, package: pkg, creditsTotal, creditsRemaining } = summary;
  const used = creditsTotal - creditsRemaining;

  if (purchase.status === "pending") {
    return (
      <div className="border border-dashed border-line-strong bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-display text-2xl font-bold uppercase tracking-wide">{pkg?.name ?? "Package"}</p>
            <p className="text-sm text-fg-muted">Started {formatShortDate(purchase.createdAt)}</p>
          </div>
          <PaymentStatus status="pending" />
        </div>
        <p className="mt-4 text-sm text-fg-muted">
          We&rsquo;re waiting for your payment to go through on Stripe. Your sessions appear here once it&rsquo;s
          paid. If you closed the payment page, nothing was charged and the held time is released automatically.
        </p>
      </div>
    );
  }

  return (
    <div
      className={`border p-5 sm:p-6 ${creditsRemaining > 0 ? "border-line bg-surface" : "border-line bg-canvas-alt opacity-80"}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-display text-2xl font-bold uppercase tracking-wide">{pkg?.name ?? "Package"}</p>
          <p className="text-sm text-fg-muted">
            {purchase.amountCents === 0 ? "Booked" : "Purchased"} {formatShortDate(purchase.createdAt)} ·{" "}
            {purchase.sessionMinutes} min sessions
          </p>
          <p className="mt-2">
            <PaymentStatus status={purchase.status} free={purchase.amountCents === 0} />
          </p>
        </div>
        <p className="text-right">
          <span className="font-display text-4xl font-bold">{creditsRemaining}</span>
          <span className="text-fg-muted"> of {creditsTotal} left</span>
        </p>
      </div>
      <div
        className="mt-4 flex gap-1"
        role="img"
        aria-label={`${used} of ${creditsTotal} sessions used or booked, ${creditsRemaining} left`}
      >
        {Array.from({ length: creditsTotal }, (_, i) => (
          <span key={i} className={`h-1.5 flex-1 ${i < used ? "bg-primary" : "bg-line-strong"}`} />
        ))}
      </div>
      {creditsRemaining > 0 && (
        <Button size="sm" className="mt-5" arrow onClick={onBook} disabled={disabled}>
          Book a session
        </Button>
      )}
    </div>
  );
}

function UpcomingRow({
  detail,
  noticeHours,
  onCancelled,
}: {
  detail: BookingDetail;
  noticeHours: number;
  onCancelled: () => void;
}) {
  const { booking, location, package: pkg, athletes } = detail;
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const label = `${formatLongDate(booking.start)}, ${formatTimeRange(booking.start, booking.end)}`;
  // Held while the customer pays on Stripe: not booked yet, so it can't be cancelled here.
  const pending = booking.status === "pending";

  const cancel = async () => {
    if (!window.confirm(`Cancel your session on ${label}?`)) return;
    setBusy(true);
    setError(null);
    try {
      await cancelBooking(booking.id, { by: "athlete" });
      onCancelled();
    } catch (err) {
      setError(err instanceof DataError ? err.message : "Couldn't cancel. Please try again.");
      setBusy(false);
    }
  };

  return (
    <li className="border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          {pending && (
            <p className="mb-2">
              <PaymentStatus status="pending" />
            </p>
          )}
          <p className="display text-2xl sm:text-3xl">{formatLongDate(booking.start)}</p>
          <p className="text-fg-muted">{formatTimeRange(booking.start, booking.end)}</p>
          {location && (
            <p className="mt-3 text-sm">
              <span className="font-semibold">{location.name}</span>
              <span className="text-fg-muted"> · {fullAddress(location)}</span>
            </p>
          )}
          <p className="mt-1 text-sm text-fg-muted">
            {pkg?.name} · {athletes.map((a) => a.name).join(", ")}
          </p>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 md:flex-col md:items-end">
          <button
            type="button"
            onClick={() =>
              downloadIcs({
                uid: `${booking.id}@coach-derrick`,
                start: booking.start,
                end: booking.end,
                title: `Basketball training with Derrick Brown${pkg ? ` (${pkg.name})` : ""}`,
                location: location ? `${location.name}, ${fullAddress(location)}` : undefined,
              })
            }
            className="text-xs font-semibold uppercase tracking-[0.14em] text-fg-muted underline decoration-line-strong underline-offset-4 hover:text-primary"
          >
            Add to calendar<span className="sr-only"> for {label}</span>
          </button>
          {location && (
            <a
              href={directionsUrl(location)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold uppercase tracking-[0.14em] text-fg-muted underline decoration-line-strong underline-offset-4 hover:text-primary"
            >
              Directions<span className="sr-only"> to {location.name} (opens in a new tab)</span> ↗
            </a>
          )}
          {!pending && (
            <button
              type="button"
              onClick={cancel}
              disabled={busy}
              className="text-xs font-semibold uppercase tracking-[0.14em] text-danger/90 underline decoration-danger/40 underline-offset-4 hover:text-danger disabled:opacity-50"
            >
              Cancel<span className="sr-only"> session on {label}</span>
            </button>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {error}
        </p>
      )}
      <p className="mt-4 text-xs text-fg-subtle">
        {pending
          ? `Awaiting payment. This time is held for you until ${booking.holdExpiresAt ? formatTime(booking.holdExpiresAt) : "the payment page closes"}.`
          : `Cancel up to ${noticeHours} hours before the session starts.`}
      </p>
    </li>
  );
}
