"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Alert, Spinner } from "@/components/ui/form";
import { PaymentStatus } from "@/components/ui/PaymentStatus";
import { openWindowsForDate } from "@/lib/availability";
import {
  cancelBooking,
  deleteManualSession,
  getAvailabilityRules,
  getBlockedTimes,
  getBookings,
  getLocations,
  getManualSessions,
  type BookingDetail,
} from "@/lib/data";
import { minutesBetween } from "@/lib/format";
import { bringingLine } from "@/lib/bringing";
import { useAsync, useDataVersion } from "@/lib/hooks";
import {
  addDays,
  formatClock,
  formatDateString,
  formatTime,
  minutesToTime,
  startOfWeek,
  toLocalDate,
  zonedTimeToUtc,
} from "@/lib/time";
import type { AvailabilityRule, BlockedTime, Location, ManualSession } from "@/lib/types";
import { SKILL_LEVELS } from "@/lib/validation";
import { AddSessionForm } from "./AddSessionForm";
import { AttendanceEditor } from "./AttendanceEditor";
import { LinkButton, useSaver, SaveMessage } from "./ui";

type View = "week" | "month";
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function monthRange(anchor: string) {
  const first = `${anchor.slice(0, 7)}-01`;
  let last = first;
  while (addDays(last, 1).slice(0, 7) === first.slice(0, 7)) last = addDays(last, 1);
  return { first, last, from: startOfWeek(first), to: addDays(startOfWeek(last), 6) };
}

function rangeLabel(view: View, anchor: string) {
  if (view === "month") {
    const [y, m] = anchor.split("-").map(Number);
    return `${MONTHS[m - 1]} ${y}`;
  }
  const from = startOfWeek(anchor);
  return `${formatDateString(from)} – ${formatDateString(addDays(from, 6))}`;
}

export function CalendarTab() {
  const version = useDataVersion();
  const today = toLocalDate(new Date());
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState(today);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const range =
    view === "week"
      ? { from: startOfWeek(anchor), to: addDays(startOfWeek(anchor), 6) }
      : { from: monthRange(anchor).from, to: monthRange(anchor).to };

  const bookings = useAsync(
    () => getBookings({ fromDate: range.from, toDate: range.to }),
    [range.from, range.to, version],
  );
  const manual = useAsync(
    () => getManualSessions({ fromDate: range.from, toDate: range.to }),
    [range.from, range.to, version],
  );
  const meta = useAsync(
    async () => ({
      rules: await getAvailabilityRules(),
      locations: await getLocations({ includeInactive: true }),
      blocked: await getBlockedTimes(),
    }),
    [version],
  );

  const step = (dir: 1 | -1) => {
    setSelectedDay(null);
    if (view === "week") setAnchor(addDays(anchor, 7 * dir));
    else {
      const [y, m] = anchor.split("-").map(Number);
      const t = new Date(Date.UTC(y, m - 1 + dir, 1));
      setAnchor(`${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-01`);
    }
  };

  const byDay = new Map<string, BookingDetail[]>();
  for (const b of bookings.data ?? []) {
    const d = toLocalDate(new Date(b.booking.start));
    byDay.set(d, [...(byDay.get(d) ?? []), b]);
  }
  const manualByDay = new Map<string, ManualSession[]>();
  for (const m of manual.data ?? []) {
    const d = toLocalDate(new Date(m.start));
    manualByDay.set(d, [...(manualByDay.get(d) ?? []), m]);
  }
  const days = Array.from({ length: view === "week" ? 7 : dayCount(range.from, range.to) }, (_, i) =>
    addDays(range.from, i),
  );
  const inView = (start: string) =>
    view === "week" || toLocalDate(new Date(start)).slice(0, 7) === anchor.slice(0, 7);
  const inRangeCount =
    (bookings.data ?? []).filter((b) => inView(b.booking.start)).length +
    (manual.data ?? []).filter((m) => inView(m.start)).length;

  return (
    <div>
      {/* Toolbar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => step(-1)}
            aria-label={`Previous ${view}`}
            className="grid h-10 w-10 place-items-center border border-line text-fg-muted hover:border-primary hover:text-primary"
          >
            ←
          </button>
          <button
            type="button"
            onClick={() => step(1)}
            aria-label={`Next ${view}`}
            className="grid h-10 w-10 place-items-center border border-line text-fg-muted hover:border-primary hover:text-primary"
          >
            →
          </button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setAnchor(today);
              setSelectedDay(null);
            }}
          >
            Today
          </Button>
          <h2 className="ml-2 font-display text-xl font-bold uppercase tracking-wide sm:text-2xl" aria-live="polite">
            {rangeLabel(view, anchor)}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Button size="sm" onClick={() => setAdding((v) => !v)} aria-expanded={adding}>
            {adding ? "Close" : "+ Add session"}
          </Button>
          <p className="text-sm text-fg-muted">
            {bookings.loading ? "…" : inRangeCount} {inRangeCount === 1 ? "session" : "sessions"}
          </p>
          <div role="group" aria-label="Calendar view" className="flex border border-line">
            {(["week", "month"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => {
                  setView(v);
                  setSelectedDay(null);
                }}
                className={`px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] ${view === v ? "bg-primary text-on-primary" : "text-fg-muted hover:text-fg"}`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      </div>

      {adding && meta.data && (
        <div className="mt-6">
          <AddSessionForm
            locations={meta.data.locations}
            initialDate={selectedDay && selectedDay >= today ? selectedDay : today}
            onCancel={() => setAdding(false)}
            onSaved={(date) => {
              // Show the week/day the session was added to.
              setAnchor(date);
              if (view === "month") setSelectedDay(date);
            }}
          />
        </div>
      )}

      {(bookings.error || manual.error) && (
        <div className="mt-6">
          <Alert title="Couldn't load bookings">
            Please refresh the page.
            {manual.error &&
              " If this keeps happening, the admin_sessions table may not exist yet: run supabase/add-admin-sessions.sql in the Supabase SQL Editor."}
          </Alert>
        </div>
      )}
      {!bookings.data || !meta.data || (!manual.data && !manual.error) ? (
        <div role="status" className="mt-8 flex items-center gap-3 text-fg-muted">
          <Spinner /> Loading calendar…
        </div>
      ) : view === "week" ? (
        <div className="mt-6 grid gap-px border border-line bg-line lg:grid-cols-7">
          {days.map((d) => (
            <DayColumn
              key={d}
              date={d}
              today={today}
              bookings={byDay.get(d) ?? []}
              manual={manualByDay.get(d) ?? []}
              {...meta.data!}
            />
          ))}
        </div>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-7 gap-px border border-line bg-line">
            {DOW.map((d) => (
              <div
                key={d}
                className="bg-canvas-alt py-2 text-center text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-fg-subtle"
              >
                {d}
              </div>
            ))}
            {days.map((d) => {
              const count = (byDay.get(d)?.length ?? 0) + (manualByDay.get(d)?.length ?? 0);
              const inMonth = d.slice(0, 7) === anchor.slice(0, 7);
              const open = meta.data!.locations.some(
                (l) => l.active && openWindowsForDate(meta.data!.rules, l.id, d).length > 0,
              );
              const selected = d === selectedDay;
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setSelectedDay(selected ? null : d)}
                  className={`flex min-h-20 flex-col items-start gap-1 p-2 text-left transition-colors sm:min-h-24 sm:p-3 ${
                    selected
                      ? "bg-surface-raised outline outline-1 -outline-offset-1 outline-primary"
                      : inMonth
                        ? "bg-surface hover:bg-surface-raised"
                        : "bg-canvas-alt text-fg-subtle hover:bg-surface"
                  }`}
                >
                  {/* Visible: day number. Screen readers: full date, count, open status. */}
                  <span className="sr-only">{formatDateString(d, "long")}: </span>
                  <span
                    aria-hidden="true"
                    className={`text-sm font-semibold ${d === today ? "grid h-6 w-6 place-items-center bg-primary text-on-primary" : ""}`}
                  >
                    {Number(d.slice(8))}
                  </span>
                  {count > 0 ? (
                    <span className="mt-auto bg-primary/20 px-1.5 py-0.5 text-[0.65rem] font-semibold text-primary">
                      {count}
                      <span className="sr-only sm:not-sr-only"> {count === 1 ? "session" : "sessions"}</span>
                    </span>
                  ) : (
                    <span className="sr-only">0 sessions</span>
                  )}
                  {open && <span className="sr-only">, open for booking</span>}
                  {open && count === 0 && <span aria-hidden="true" className="mt-auto h-1 w-4 bg-line-strong" />}
                </button>
              );
            })}
          </div>
          <p className="mt-3 flex items-center gap-2 text-xs text-fg-subtle">
            <span aria-hidden="true" className="h-1 w-4 bg-line-strong" /> Open for booking, no sessions yet. Select a
            day to see details.
          </p>
          {selectedDay && (
            <div className="mt-6 border border-line">
              <DayColumn
                date={selectedDay}
                today={today}
                bookings={byDay.get(selectedDay) ?? []}
                manual={manualByDay.get(selectedDay) ?? []}
                {...meta.data}
                expanded
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}

function dayCount(from: string, to: string) {
  let n = 1;
  for (let d = from; d < to; d = addDays(d, 1)) n++;
  return n;
}

function DayColumn({
  date,
  today,
  bookings,
  manual,
  rules,
  locations,
  blocked,
  expanded,
}: {
  date: string;
  today: string;
  bookings: BookingDetail[];
  manual: ManualSession[];
  rules: AvailabilityRule[];
  locations: Location[];
  blocked: BlockedTime[];
  expanded?: boolean;
}) {
  const dayStart = zonedTimeToUtc(date, "00:00").getTime();
  const dayEnd = zonedTimeToUtc(addDays(date, 1), "00:00").getTime();
  const openings = locations
    .filter((l) => l.active)
    .flatMap((l) => openWindowsForDate(rules, l.id, date).map((w) => ({ loc: l, ...w })));
  const blocks = blocked.filter((b) => Date.parse(b.start) < dayEnd && Date.parse(b.end) > dayStart);
  const isToday = date === today;
  const past = date < today;

  return (
    <div className={`flex flex-col bg-surface p-4 lg:min-h-40 ${past ? "opacity-80" : ""}`}>
      <h3 className="flex items-baseline gap-2">
        <span
          className={`text-[0.65rem] font-semibold uppercase tracking-[0.16em] ${isToday ? "text-primary" : "text-fg-subtle"}`}
        >
          {expanded ? formatDateString(date, "long") : formatDateString(date).split(",")[0]}
        </span>
        {!expanded && (
          <span className={`font-display text-2xl font-bold ${isToday ? "text-primary" : ""}`}>
            {Number(date.slice(8))}
          </span>
        )}
        {isToday && <span className="sr-only">(today)</span>}
      </h3>

      {(openings.length > 0 || blocks.length > 0) && (
        <ul className="mt-3 space-y-1 text-[0.7rem] leading-snug text-fg-subtle">
          {openings.map((o, i) => (
            <li key={i}>
              Open {formatClock(minutesToTime(o.start))}–{formatClock(minutesToTime(o.end))} ·{" "}
              {shortGym(o.loc.name)}
            </li>
          ))}
          {blocks.map((b) => (
            <li key={b.id} className="text-danger/90">
              Blocked{b.reason ? `: ${b.reason}` : ""}
              {b.locationId ? ` · ${shortGym(locations.find((l) => l.id === b.locationId)?.name)}` : ""}
            </li>
          ))}
        </ul>
      )}

      <ul className="mt-3 space-y-2">
        {[
          ...bookings.map((b) => ({ start: b.booking.start, key: b.booking.id, card: <BookingCard detail={b} /> })),
          ...manual.map((m) => ({
            start: m.start,
            key: m.id,
            card: <ManualSessionCard session={m} locations={locations} />,
          })),
        ]
          .sort((a, b) => a.start.localeCompare(b.start))
          .map((item) => (
            <li key={item.key}>{item.card}</li>
          ))}
      </ul>
      {bookings.length + manual.length === 0 && <p className="mt-3 text-xs text-fg-subtle">No sessions</p>}
    </div>
  );
}

/**
 * Short gym name for the calendar: the first word of the name, unless the
 * gym is listed here. Add an entry to give a gym a custom short name.
 */
const SHORT_GYM_NAMES: Record<string, string> = {
  "tomlinson south meridian ymca": "South",
};
const shortGym = (name: string | undefined) =>
  name ? SHORT_GYM_NAMES[name.trim().toLowerCase()] ?? name.split(" ")[0] : "";

const skill = (v: string) => SKILL_LEVELS.find((s) => s.value === v)?.label.split(" — ")[0] ?? v;

function BookingCard({ detail }: { detail: BookingDetail }) {
  const { booking, athletes, customer, location, package: pkg } = detail;
  const saver = useSaver();
  const names = athletes.map((a) => a.name).join(", ") || "Athlete";
  // Held while the customer pays on Stripe; becomes a normal session once paid.
  const pending = booking.status === "pending";

  return (
    <details
      className={`group bg-surface-raised ${pending ? "border border-l-2 border-dashed border-line-strong" : "border-l-2 border-primary"}`}
    >
      <summary className="cursor-pointer list-none p-2.5 marker:hidden [&::-webkit-details-marker]:hidden">
        <span className="block text-xs font-semibold text-primary">
          {formatTime(booking.start)}–{formatTime(booking.end)}
        </span>
        <span className="block truncate text-sm font-semibold">{names}</span>
        <span className="block truncate text-[0.7rem] text-fg-muted">
          {pkg?.name.replace(" Package", "")} · {shortGym(location?.name)}
        </span>
        <span className="mt-1.5 block">
          <PaymentStatus status={pending ? "pending" : (detail.paymentStatus ?? "paid")} free={detail.amountCents === 0} />
        </span>
      </summary>
      <div className="space-y-3 border-t border-line p-3 text-xs text-fg-muted">
        <div>
          <p className="font-semibold text-fg">{location?.name}</p>
          <p>
            {pkg?.name} · {minutesBetween(booking.start, booking.end)} min
          </p>
        </div>
        <ul className="space-y-0.5">
          {athletes.map((a) => (
            <li key={a.id}>
              <span className="text-fg">{a.name}</span> · {a.age} · {skill(a.skillLevel)}
            </li>
          ))}
        </ul>
        {customer && (
          <div>
            <p className="text-fg">{customer.name}</p>
            <p>
              <a
                className="underline underline-offset-2 hover:text-primary"
                href={`tel:${customer.phone.replace(/[^\d+]/g, "")}`}
              >
                {customer.phone}
              </a>
            </p>
            <p className="break-all">
              <a className="underline underline-offset-2 hover:text-primary" href={`mailto:${customer.email}`}>
                {customer.email}
              </a>
            </p>
          </div>
        )}
        {booking.notes && <p className="whitespace-pre-line italic">“{booking.notes}”</p>}
        {pkg && pkg.priceCents > 0 && detail.amountCents !== 0 && (
          <p>
            <span className="text-fg">Bringing others:</span> {bringingLine(booking.bringingOthers, booking.bringingNote ?? null)}
          </p>
        )}
        {!pending && <AttendanceEditor session={{ bookingId: booking.id }} attended={detail.attended} label={names} />}
        {pending ? (
          <p className="pt-1">
            Awaiting payment on Stripe. The time is held until{" "}
            {booking.holdExpiresAt ? formatTime(booking.holdExpiresAt) : "the payment page closes"}; if they don&rsquo;t
            pay, it frees up automatically.
          </p>
        ) : (
          <div className="flex flex-col gap-1 pt-1">
            <LinkButton
              tone="danger"
              label={`Cancel session for ${names}`}
              onClick={() => {
                if (
                  window.confirm(
                    `Cancel ${names}'s session on ${formatDateString(toLocalDate(new Date(booking.start)))} at ${formatTime(booking.start)}? The session credit goes back to their account.`,
                  )
                ) {
                  void saver.run(() => cancelBooking(booking.id, { by: "admin" }));
                }
              }}
            >
              Cancel session
            </LinkButton>
            <SaveMessage message={saver.message} />
          </div>
        )}
      </div>
    </details>
  );
}

/** A session Derrick added himself: no payment, can be removed. */
function ManualSessionCard({ session, locations }: { session: ManualSession; locations: Location[] }) {
  const saver = useSaver();
  const gym = session.locationId ? locations.find((l) => l.id === session.locationId) : null;
  const where = gym?.name ?? session.otherLocation ?? "Gym";
  return (
    <details className="group border-l-2 border-fg-muted bg-surface-raised">
      <summary className="cursor-pointer list-none p-2.5 marker:hidden [&::-webkit-details-marker]:hidden">
        <span className="block text-xs font-semibold text-primary">
          {formatTime(session.start)}–{formatTime(session.end)}
        </span>
        <span className="block truncate text-sm font-semibold">{session.athleteName}</span>
        <span className="block truncate text-[0.7rem] text-fg-muted">{gym ? shortGym(gym.name) : where}</span>
        <span className="mt-1.5 inline-block bg-canvas-alt px-1.5 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-fg-subtle">
          Added by you
        </span>
      </summary>
      <div className="space-y-3 border-t border-line p-3 text-xs text-fg-muted">
        <p className="font-semibold text-fg">{where}</p>
        {session.notes && <p className="whitespace-pre-line italic">“{session.notes}”</p>}
        <AttendanceEditor session={{ adminSessionId: session.id }} attended={session.attended} label={session.athleteName} />
        <div className="flex flex-col gap-1 pt-1">
          <LinkButton
            tone="danger"
            label={`Remove session for ${session.athleteName}`}
            onClick={() => {
              if (
                window.confirm(
                  `Remove ${session.athleteName}'s session on ${formatDateString(toLocalDate(new Date(session.start)))} at ${formatTime(session.start)}? The time opens up for online booking again.`,
                )
              ) {
                void saver.run(() => deleteManualSession(session.id));
              }
            }}
          >
            Remove session
          </LinkButton>
          <SaveMessage message={saver.message} />
        </div>
      </div>
    </details>
  );
}
