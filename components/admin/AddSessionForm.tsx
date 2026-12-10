"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Select, TextArea, TextInput } from "@/components/ui/form";
import { addManualSession, findCalendarConflicts } from "@/lib/data";
import { formatDateString, isValidDate, toLocalDate, zonedTimeToUtc } from "@/lib/time";
import type { Location } from "@/lib/types";
import { SaveMessage, useSaver } from "./ui";

const OTHER = "__other";
const LENGTHS = [30, 45, 60, 75, 90, 120];

/**
 * "Add session": for a client who books with Derrick directly (text, call),
 * not through the website. Shows on the calendar and blocks that time for
 * online booking. No payment is recorded.
 */
export function AddSessionForm({
  locations,
  initialDate,
  onSaved,
  onCancel,
}: {
  locations: Location[];
  initialDate?: string;
  onSaved: (date: string) => void;
  onCancel: () => void;
}) {
  const gyms = locations.filter((l) => l.active);
  const [athleteName, setAthleteName] = useState("");
  const [date, setDate] = useState(initialDate ?? toLocalDate(new Date()));
  const [time, setTime] = useState("17:00");
  const [minutes, setMinutes] = useState(60);
  const [gym, setGym] = useState(gyms[0]?.id ?? OTHER);
  const [otherGym, setOtherGym] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const saver = useSaver();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!athleteName.trim()) errs.name = "Enter the athlete's name.";
    if (!isValidDate(date)) errs.date = "Pick a date.";
    if (!/^\d{2}:\d{2}$/.test(time)) errs.time = "Pick a start time.";
    if (gym === OTHER && !otherGym.trim()) errs.otherGym = "Type the gym's name and address.";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const startDate = zonedTimeToUtc(date, time);
    const start = startDate.toISOString();
    const end = new Date(startDate.getTime() + minutes * 60_000).toISOString();

    // Warn about anything else at that time, but let Derrick decide.
    try {
      const conflicts = await findCalendarConflicts(start, end);
      if (
        conflicts.length > 0 &&
        !window.confirm(`This overlaps with:\n\n${conflicts.map((c) => `• ${c}`).join("\n")}\n\nAdd the session anyway?`)
      ) {
        return;
      }
    } catch {
      // Couldn't check: carry on and save.
    }

    const ok = await saver.run(
      () =>
        addManualSession({
          athleteName,
          locationId: gym === OTHER ? null : gym,
          otherLocation: gym === OTHER ? otherGym : null,
          start,
          end,
          notes,
        }),
      `Added ${athleteName.trim()} on ${formatDateString(date)}.`,
    );
    if (ok) {
      setAthleteName("");
      setNotes("");
      onSaved(date);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5 border border-line bg-surface p-5 sm:p-6">
      <div>
        <h3 className="font-display text-2xl font-bold uppercase tracking-wide">Add a session</h3>
        <p className="mt-1 max-w-2xl text-sm text-fg-muted">
          For clients who book with you directly, by text or phone. It shows on your calendar and that time is no longer
          offered on the booking page. No payment is recorded.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Field id="as-name" label="Athlete name" error={errors.name}>
          {(a) => (
            <TextInput
              {...a}
              value={athleteName}
              maxLength={120}
              autoComplete="off"
              invalid={!!errors.name}
              onChange={(e) => setAthleteName(e.target.value)}
            />
          )}
        </Field>
        <Field id="as-gym" label="Gym">
          {(a) => (
            <Select {...a} value={gym} onChange={(e) => setGym(e.target.value)}>
              {gyms.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
              <option value={OTHER}>Other gym (type it in)</option>
            </Select>
          )}
        </Field>
      </div>

      {gym === OTHER && (
        <Field
          id="as-other"
          label="Other gym"
          error={errors.otherGym}
          hint="Name and address, e.g. Kuna High School, 637 E Deer Flat Rd. Saved for this session only; to offer a gym for online booking, add it in the Locations tab."
        >
          {(a) => (
            <TextInput
              {...a}
              value={otherGym}
              maxLength={200}
              invalid={!!errors.otherGym}
              onChange={(e) => setOtherGym(e.target.value)}
            />
          )}
        </Field>
      )}

      <div className="grid gap-5 sm:grid-cols-3">
        <Field id="as-date" label="Date" error={errors.date}>
          {(a) => (
            <TextInput {...a} type="date" value={date} invalid={!!errors.date} onChange={(e) => setDate(e.target.value)} />
          )}
        </Field>
        <Field id="as-time" label="Start time" error={errors.time}>
          {(a) => (
            <TextInput
              {...a}
              type="time"
              step={300}
              value={time}
              invalid={!!errors.time}
              onChange={(e) => setTime(e.target.value)}
            />
          )}
        </Field>
        <Field id="as-length" label="Length">
          {(a) => (
            <Select {...a} value={String(minutes)} onChange={(e) => setMinutes(Number(e.target.value))}>
              {LENGTHS.map((m) => (
                <option key={m} value={m}>
                  {m} min
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>

      <Field id="as-notes" label="Notes" optional hint="Only you see this, e.g. parent's phone number or how they paid.">
        {(a) => (
          <TextArea {...a} value={notes} maxLength={1000} className="min-h-20" onChange={(e) => setNotes(e.target.value)} />
        )}
      </Field>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={saver.busy}>
          {saver.busy ? "Adding…" : "Add session"}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Close
        </Button>
        <SaveMessage message={saver.message} />
      </div>
    </form>
  );
}
