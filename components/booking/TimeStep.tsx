"use client";

import { forwardRef, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Alert, Spinner } from "@/components/ui/form";
import { groupSlotsByDate } from "@/lib/availability";
import { getAvailableSlots, getLocations } from "@/lib/data";
import { useAsync, useDataVersion } from "@/lib/hooks";
import { addDays, formatDateString, formatTime, toLocalDate, weekdayOf } from "@/lib/time";
import type { Location, Package, Slot } from "@/lib/types";
import { StepShell } from "./StepShell";

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const monthOf = (date: string) => date.slice(0, 7); // "2026-12"
function shiftMonth(month: string, by: number) {
  const [y, m] = month.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`;
}
function monthLabel(month: string) {
  const [y, m] = month.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}
function daysOfMonth(month: string): string[] {
  const out: string[] = [];
  for (let d = `${month}-01`; monthOf(d) === month; d = addDays(d, 1)) out.push(d);
  return out;
}

type Props = {
  pkg: Package;
  location: Location;
  selected: Slot | null;
  onSelect: (slot: Slot) => void;
  onChangeLocation: (locationId: string) => void;
  onBack: () => void;
  /** Session length to book. Defaults to the package's; booking from a purchase passes the length that was bought. */
  sessionMinutes?: number;
};

export const TimeStep = forwardRef<HTMLHeadingElement, Props>(function TimeStep(
  { pkg, location, selected, onSelect, onChangeLocation, onBack, sessionMinutes },
  ref,
) {
  const minutes = sessionMinutes ?? pkg.sessionMinutes;
  const version = useDataVersion();
  const slotsState = useAsync(
    () => getAvailableSlots({ packageId: pkg.id, locationId: location.id, durationMinutes: minutes }),
    [pkg.id, location.id, minutes, version],
  );
  const slots = useMemo(() => (slotsState.loading ? undefined : slotsState.data), [slotsState]);
  const byDate = useMemo(() => groupSlotsByDate(slots ?? []), [slots]);
  const dates = [...byDate.keys()];

  // Keep the previous choice only if it's still offered.
  const stillOpen = selected && slots?.some((s) => s.start === selected.start && s.locationId === selected.locationId);
  const [pickedDate, setPickedDate] = useState<string | null>(selected?.date ?? null);
  const [pickedStart, setPickedStart] = useState<string | null>(selected?.start ?? null);
  const [monthOverride, setMonthOverride] = useState<string | null>(null);
  const [error, setError] = useState(false);

  const activeDate = pickedDate && byDate.has(pickedDate) ? pickedDate : (dates[0] ?? null);
  const daySlots = activeDate ? (byDate.get(activeDate) ?? []) : [];
  const activeSlot = daySlots.find((s) => s.start === pickedStart) ?? null;

  const today = toLocalDate(new Date());
  const firstMonth = monthOf(dates[0] ?? today);
  const lastMonth = monthOf(dates.at(-1) ?? today);
  const month = monthOverride ?? monthOf(activeDate ?? today);

  const actions = (
    <>
      <Button variant="ghost" onClick={onBack}>
        ← Back
      </Button>
      <Button
        arrow
        disabled={!slots || dates.length === 0}
        onClick={() => {
          if (activeSlot) onSelect(activeSlot);
          else setError(true);
        }}
      >
        Continue
      </Button>
    </>
  );

  const intro = (
    <>
      <p>
        {minutes}-minute sessions at <span className="text-fg">{location.name}</span>.
        {pkg.sessions > 1 && " Pick your first session; you can book the rest later from your account."}
      </p>
      <p className="mt-1 text-sm text-fg-subtle">All times are Mountain Time (Boise).</p>
    </>
  );

  if (slotsState.error && !slots) {
    return (
      <StepShell ref={ref} title="Pick a date & time" intro={intro} actions={actions}>
        <Alert title="We couldn't load open times">Please refresh the page and try again.</Alert>
      </StepShell>
    );
  }

  if (!slots) {
    return (
      <StepShell ref={ref} title="Pick a date & time" intro={intro} actions={actions}>
        <div role="status" className="flex items-center gap-3 border border-line bg-surface p-8 text-fg-muted">
          <Spinner /> Loading open times…
        </div>
      </StepShell>
    );
  }

  if (dates.length === 0) {
    return (
      <StepShell ref={ref} title="Pick a date & time" intro={intro} actions={actions}>
        <NoSlots pkg={pkg} minutes={minutes} location={location} onChangeLocation={onChangeLocation} />
      </StepShell>
    );
  }

  const cells = daysOfMonth(month);
  const leading = weekdayOf(cells[0]);

  return (
    <StepShell ref={ref} title="Pick a date & time" intro={intro} actions={actions}>
      {selected && !stillOpen && (
        <div className="mb-6">
          <Alert tone="info" title="Your earlier time is no longer available">
            It may have just been booked. Please choose another time.
          </Alert>
        </div>
      )}

      <div className="grid gap-8 md:grid-cols-[1fr_15rem]">
        {/* Calendar */}
        <div className="border border-line bg-surface p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setMonthOverride(shiftMonth(month, -1))}
              disabled={month <= firstMonth}
              aria-label="Previous month"
              className="grid h-10 w-10 place-items-center border border-line text-fg-muted transition-colors hover:border-primary hover:text-primary disabled:pointer-events-none disabled:opacity-30"
            >
              ←
            </button>
            <h3 className="font-display text-xl font-bold uppercase tracking-wide" aria-live="polite">
              {monthLabel(month)}
            </h3>
            <button
              type="button"
              onClick={() => setMonthOverride(shiftMonth(month, 1))}
              disabled={month >= lastMonth}
              aria-label="Next month"
              className="grid h-10 w-10 place-items-center border border-line text-fg-muted transition-colors hover:border-primary hover:text-primary disabled:pointer-events-none disabled:opacity-30"
            >
              →
            </button>
          </div>

          <div className="mt-5 grid grid-cols-7 gap-1 text-center" role="presentation">
            {WEEKDAY_SHORT.map((d) => (
              <div key={d} aria-hidden="true" className="pb-2 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-fg-subtle">
                {d.slice(0, 2)}
              </div>
            ))}
            {Array.from({ length: leading }, (_, i) => (
              <div key={`pad-${i}`} aria-hidden="true" />
            ))}
            {cells.map((date) => {
              const count = byDate.get(date)?.length ?? 0;
              const isActive = date === activeDate;
              const day = Number(date.slice(8));
              if (!count) {
                return (
                  <div
                    key={date}
                    aria-hidden="true"
                    className={`grid aspect-square place-items-center text-sm ${date < today ? "text-fg-subtle line-through decoration-fg-subtle/50" : "text-fg-subtle"}`}
                  >
                    {day}
                  </div>
                );
              }
              return (
                <button
                  key={date}
                  type="button"
                  aria-pressed={isActive}
                  aria-label={`${formatDateString(date, "long")}, ${count} ${count === 1 ? "time" : "times"} available`}
                  onClick={() => {
                    setPickedDate(date);
                    setPickedStart(null);
                    setError(false);
                  }}
                  className={`relative grid aspect-square place-items-center text-sm font-semibold transition-colors duration-200 ${
                    isActive ? "bg-primary text-on-primary" : "bg-surface-raised text-fg hover:bg-primary/20"
                  }`}
                >
                  {day}
                  {!isActive && <span aria-hidden="true" className="absolute bottom-1.5 h-1 w-1 rounded-full bg-primary" />}
                </button>
              );
            })}
          </div>
          <p className="mt-4 flex items-center gap-2 text-xs text-fg-subtle">
            <span aria-hidden="true" className="h-1 w-1 rounded-full bg-primary" /> Days with open times
          </p>
        </div>

        {/* Times for the chosen day */}
        <div>
          {activeDate && (
            <fieldset aria-describedby={error && !activeSlot ? "time-error" : undefined}>
              <legend className="text-xs font-semibold uppercase tracking-[0.2em] text-fg-subtle">
                {formatDateString(activeDate, "long")}
              </legend>
              <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-1">
                {daySlots.map((s) => {
                  const checked = s.start === activeSlot?.start;
                  return (
                    <label
                      key={s.start}
                      className={`flex cursor-pointer items-center justify-center border px-3 py-3 text-sm font-semibold transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary ${
                        checked ? "border-primary bg-primary text-on-primary" : "border-line-strong text-fg hover:border-primary"
                      }`}
                    >
                      <input
                        type="radio"
                        name="slot"
                        value={s.start}
                        checked={checked}
                        onChange={() => {
                          setPickedStart(s.start);
                          setError(false);
                        }}
                        className="sr-only"
                      />
                      {formatTime(s.start)} – {formatTime(s.end)}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}
          {error && !activeSlot && (
            <p id="time-error" role="alert" className="mt-4 text-sm text-danger">
              Choose a time to continue.
            </p>
          )}
        </div>
      </div>
    </StepShell>
  );
});

/** Shown when the chosen gym has nothing open: suggest other gyms that do. */
function NoSlots({
  pkg,
  minutes,
  location,
  onChangeLocation,
}: {
  pkg: Package;
  minutes: number;
  location: Location;
  onChangeLocation: (id: string) => void;
}) {
  const version = useDataVersion();
  const others = useAsync(async () => {
    const locs = (await getLocations()).filter((l) => l.id !== location.id);
    const counts = await Promise.all(
      locs.map(async (l) => ({ location: l, count: (await getAvailableSlots({ packageId: pkg.id, locationId: l.id, durationMinutes: minutes })).length })),
    );
    return counts.filter((c) => c.count > 0);
  }, [pkg.id, minutes, location.id, version]);

  return (
    <div className="space-y-6">
      <Alert tone="info" title={`No open times at ${location.name} right now`}>
        Derrick&rsquo;s schedule at this gym is full or not posted yet. Try another gym, or check back soon.
        {/* TODO: add "Contact Derrick" once his email/phone are available. */}
      </Alert>
      {others.data && others.data.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-fg-subtle">Open times at other gyms</p>
          <ul className="mt-3 grid gap-2">
            {others.data.map(({ location: l, count }) => (
              <li key={l.id}>
                <button
                  type="button"
                  onClick={() => onChangeLocation(l.id)}
                  className="flex w-full items-center justify-between border border-line bg-surface px-5 py-4 text-left transition-colors hover:border-primary"
                >
                  <span>
                    <span className="block font-semibold">{l.name}</span>
                    <span className="text-sm text-fg-muted">{l.city}</span>
                  </span>
                  <span className="text-sm text-primary">
                    {count} open {count === 1 ? "time" : "times"} →
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
