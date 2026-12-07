"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Select, Spinner, TextInput } from "@/components/ui/form";
import {
  deleteAvailabilityRule,
  getAvailabilityRules,
  getAvailableSlots,
  getLocations,
  saveAvailabilityRule,
} from "@/lib/data";
import { useAsync, useDataVersion } from "@/lib/hooks";
import { addDays, formatClock, formatDateString, toLocalDate, WEEKDAY_NAMES } from "@/lib/time";
import type { AvailabilityRule, Location, Weekday } from "@/lib/types";
import { Empty, LinkButton, Panel, SaveMessage, StatusPill, useSaver } from "./ui";

type Weekly = Extract<AvailabilityRule, { kind: "weekly" }>;
type OneOff = Extract<AvailabilityRule, { kind: "date" }>;

export function AvailabilityTab() {
  const version = useDataVersion();
  const data = useAsync(
    async () => ({ rules: await getAvailabilityRules(), locations: await getLocations({ includeInactive: true }) }),
    [version],
  );
  if (!data.data) {
    return (
      <div role="status" className="flex items-center gap-3 text-fg-muted">
        <Spinner /> Loading…
      </div>
    );
  }
  const { rules, locations } = data.data;
  return (
    <div className="space-y-8">
      <SlotPreview locations={locations} version={version} />
      <WeeklyPanel rules={rules.filter((r): r is Weekly => r.kind === "weekly")} locations={locations} />
      <OneOffPanel rules={rules.filter((r): r is OneOff => r.kind === "date")} locations={locations} />
    </div>
  );
}

// ---------------------------------------------------------------- preview

/** Proof that the rules work: how many times /book will offer, per gym. */
function SlotPreview({ locations, version }: { locations: Location[]; version: number }) {
  const today = toLocalDate(new Date());
  const to = addDays(today, 13);
  const counts = useAsync(
    () =>
      Promise.all(
        locations
          .filter((l) => l.active)
          .map(async (l) => ({
            location: l,
            count: (await getAvailableSlots({ packageId: "light", locationId: l.id, fromDate: today, toDate: to }))
              .length,
          })),
      ),
    [version, today],
  );
  return (
    <Panel
      title="What athletes can book"
      description="Open 60-minute start times on the booking page over the next 14 days, after time off, existing bookings, minimum notice and buffer."
    >
      {!counts.data ? (
        <p className="text-sm text-fg-subtle">Counting…</p>
      ) : (
        <ul className="grid gap-px border border-line bg-line sm:grid-cols-3">
          {counts.data.map(({ location, count }) => (
            <li key={location.id} className="bg-canvas-alt p-4">
              <p className="font-display text-4xl font-bold">{count}</p>
              <p className="text-sm text-fg-muted">{location.name}</p>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

// ----------------------------------------------------------------- weekly

const WEEK_ORDER: Weekday[] = [1, 2, 3, 4, 5, 6, 0]; // Monday first, like most schedules

function WeeklyPanel({ rules, locations }: { rules: Weekly[]; locations: Location[] }) {
  const [editing, setEditing] = useState<Weekly | null>(null);
  const saver = useSaver();

  const sorted = [...rules].sort(
    (a, b) => WEEK_ORDER.indexOf(a.weekday) - WEEK_ORDER.indexOf(b.weekday) || a.startTime.localeCompare(b.startTime),
  );

  return (
    <Panel
      title="Weekly hours"
      description="Repeats every week. Times are Mountain Time (Boise). Sessions only start where they can finish before the end time."
    >
      <WeeklyForm key={editing?.id ?? "new"} locations={locations} editing={editing} onDone={() => setEditing(null)} />

      <div className="mt-8 space-y-6">
        {locations.map((loc) => {
          const list = sorted.filter((r) => r.locationId === loc.id);
          return (
            <div key={loc.id}>
              <h3 className="flex flex-wrap items-center gap-3 text-sm font-semibold">
                {loc.name}
                {!loc.active && <StatusPill active={false} />}
              </h3>
              {list.length === 0 ? (
                <p className="mt-2 text-sm text-fg-subtle">No weekly hours.</p>
              ) : (
                <ul className="mt-2 divide-y divide-line border-y border-line">
                  {list.map((r) => {
                    const label = `${WEEKDAY_NAMES[r.weekday]} ${formatClock(r.startTime)} – ${formatClock(r.endTime)}`;
                    return (
                      <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <span className={r.active ? "" : "text-fg-subtle line-through"}>
                          <span className="inline-block w-28 font-semibold">{WEEKDAY_NAMES[r.weekday]}</span>
                          {formatClock(r.startTime)} – {formatClock(r.endTime)}
                        </span>
                        <span className="flex items-center gap-4">
                          <StatusPill active={r.active} />
                          <LinkButton
                            label={`${r.active ? "Pause" : "Resume"} ${label}`}
                            onClick={() => saver.run(() => saveAvailabilityRule({ ...r, active: !r.active }))}
                          >
                            {r.active ? "Pause" : "Resume"}
                          </LinkButton>
                          <LinkButton label={`Edit ${label}`} onClick={() => setEditing(r)}>
                            Edit
                          </LinkButton>
                          <LinkButton
                            tone="danger"
                            label={`Delete ${label}`}
                            onClick={() =>
                              window.confirm(`Delete ${label}?`) && saver.run(() => deleteAvailabilityRule(r.id))
                            }
                          >
                            Delete
                          </LinkButton>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-4">
        <SaveMessage message={saver.message} />
      </div>
    </Panel>
  );
}

function WeeklyForm({
  locations,
  editing,
  onDone,
}: {
  locations: Location[];
  editing: Weekly | null;
  onDone: () => void;
}) {
  const active = locations.filter((l) => l.active || l.id === editing?.locationId);
  const [locationId, setLocationId] = useState(editing?.locationId ?? active[0]?.id ?? "");
  const [days, setDays] = useState<Weekday[]>(editing ? [editing.weekday] : []);
  const [start, setStart] = useState(editing?.startTime ?? "16:00");
  const [end, setEnd] = useState(editing?.endTime ?? "20:00");
  const [dayError, setDayError] = useState<string>();
  const saver = useSaver();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (days.length === 0) {
      setDayError("Choose at least one day.");
      return;
    }
    setDayError(undefined);
    const ok = await saver.run(
      async () => {
        if (editing) {
          await saveAvailabilityRule({ ...editing, locationId, weekday: days[0], startTime: start, endTime: end });
        } else {
          for (const weekday of days) {
            await saveAvailabilityRule({
              kind: "weekly",
              locationId,
              weekday,
              startTime: start,
              endTime: end,
              active: true,
            });
          }
        }
      },
      editing ? "Hours updated." : "Hours added.",
    );
    if (ok) {
      if (!editing) setDays([]);
      onDone();
    }
  };

  return (
    <form onSubmit={submit} noValidate className="border border-line bg-canvas-alt p-5">
      <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
        {editing ? "Edit hours" : "Add weekly hours"}
      </p>
      <div className="grid gap-5 md:grid-cols-[1.2fr_1fr_1fr]">
        <Field id="wk-loc" label="Location">
          {(a) => (
            <Select {...a} value={locationId} onChange={(e) => setLocationId(e.target.value)}>
              {active.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field id="wk-start" label="Start">
          {(a) => <TextInput {...a} type="time" step={900} value={start} onChange={(e) => setStart(e.target.value)} />}
        </Field>
        <Field id="wk-end" label="End">
          {(a) => <TextInput {...a} type="time" step={900} value={end} onChange={(e) => setEnd(e.target.value)} />}
        </Field>
      </div>
      <fieldset className="mt-5" aria-describedby={dayError ? "wk-days-error" : undefined}>
        <legend className="mb-2 text-sm font-medium">{editing ? "Day" : "Days"}</legend>
        <div className="flex flex-wrap gap-2">
          {WEEK_ORDER.map((d) => {
            const on = days.includes(d);
            return (
              <label
                key={d}
                className={`cursor-pointer border px-3 py-2 text-xs font-semibold uppercase tracking-[0.12em] transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary ${
                  on ? "border-primary bg-primary text-on-primary" : "border-line-strong text-fg-muted hover:border-primary"
                }`}
              >
                <input
                  type={editing ? "radio" : "checkbox"}
                  name="wk-days"
                  className="sr-only"
                  checked={on}
                  onChange={() => setDays(editing ? [d] : on ? days.filter((x) => x !== d) : [...days, d])}
                />
                {WEEKDAY_NAMES[d].slice(0, 3)}
                <span className="sr-only">{WEEKDAY_NAMES[d].slice(3)}</span>
              </label>
            );
          })}
        </div>
        {dayError && (
          <p id="wk-days-error" role="alert" className="mt-2 text-sm text-danger">
            {dayError}
          </p>
        )}
      </fieldset>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <Button type="submit" size="sm" disabled={saver.busy || active.length === 0}>
          {editing ? "Save changes" : "Add hours"}
        </Button>
        {editing && (
          <Button size="sm" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        )}
        <SaveMessage message={saver.message} />
      </div>
    </form>
  );
}

// ---------------------------------------------------------------- one-off

function OneOffPanel({ rules, locations }: { rules: OneOff[]; locations: Location[] }) {
  const today = toLocalDate(new Date());
  const upcoming = rules
    .filter((r) => r.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
  const active = locations.filter((l) => l.active);
  const [locationId, setLocationId] = useState(active[0]?.id ?? "");
  const [date, setDate] = useState(addDays(today, 7));
  const [start, setStart] = useState("10:00");
  const [end, setEnd] = useState("12:00");
  const saver = useSaver();
  const listSaver = useSaver();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    await saver.run(
      () => saveAvailabilityRule({ kind: "date", locationId, date, startTime: start, endTime: end, active: true }),
      "Opening added.",
    );
  };

  return (
    <Panel
      title="One-off openings"
      description="Extra times on a single date, on top of weekly hours (e.g. a holiday camp day)."
    >
      <form onSubmit={submit} noValidate className="border border-line bg-canvas-alt p-5">
        <div className="grid gap-5 md:grid-cols-[1.2fr_1fr_1fr_1fr]">
          <Field id="oo-loc" label="Location">
            {(a) => (
              <Select {...a} value={locationId} onChange={(e) => setLocationId(e.target.value)}>
                {active.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field id="oo-date" label="Date">
            {(a) => <TextInput {...a} type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />}
          </Field>
          <Field id="oo-start" label="Start">
            {(a) => (
              <TextInput {...a} type="time" step={900} value={start} onChange={(e) => setStart(e.target.value)} />
            )}
          </Field>
          <Field id="oo-end" label="End">
            {(a) => <TextInput {...a} type="time" step={900} value={end} onChange={(e) => setEnd(e.target.value)} />}
          </Field>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <Button type="submit" size="sm" disabled={saver.busy || active.length === 0}>
            Add opening
          </Button>
          <SaveMessage message={saver.message} />
        </div>
      </form>

      <div className="mt-6">
        {upcoming.length === 0 ? (
          <Empty>No upcoming one-off openings.</Empty>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {upcoming.map((r) => {
              const loc = locations.find((l) => l.id === r.locationId);
              const label = `${formatDateString(r.date)} ${formatClock(r.startTime)} – ${formatClock(r.endTime)}`;
              return (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span>
                    <span className="font-semibold">{formatDateString(r.date)}</span>
                    <span className="text-fg-muted">
                      {" "}
                      · {formatClock(r.startTime)} – {formatClock(r.endTime)} · {loc?.name}
                    </span>
                  </span>
                  <LinkButton
                    tone="danger"
                    label={`Delete opening ${label}`}
                    onClick={() =>
                      window.confirm(`Delete the opening on ${label}?`) &&
                      listSaver.run(() => deleteAvailabilityRule(r.id))
                    }
                  >
                    Delete
                  </LinkButton>
                </li>
              );
            })}
          </ul>
        )}
        <div className="mt-3">
          <SaveMessage message={listSaver.message} />
        </div>
      </div>
    </Panel>
  );
}
