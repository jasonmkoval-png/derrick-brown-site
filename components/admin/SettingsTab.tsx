"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Select, Spinner, TextInput } from "@/components/ui/form";
import { completeCheckout, getAvailableSlots, getSettings, resetMockDb, saveSettings } from "@/lib/data";
import { useAsync, useDataVersion } from "@/lib/hooks";
import type { BookingSettings } from "@/lib/types";
import { Panel, SaveMessage, useSaver } from "./ui";

export function SettingsTab() {
  const version = useDataVersion();
  const settings = useAsync(getSettings, [version]);
  return (
    <div className="space-y-8">
      {settings.data ? (
        <SettingsForm initial={settings.data} />
      ) : (
        <div role="status" className="flex items-center gap-3 text-fg-muted">
          <Spinner /> Loading…
        </div>
      )}
      <DevTools />
    </div>
  );
}

function SettingsForm({ initial }: { initial: BookingSettings }) {
  const [v, setV] = useState({
    minNoticeHours: String(initial.minNoticeHours),
    bufferMinutes: String(initial.bufferMinutes),
    slotIntervalMinutes: String(initial.slotIntervalMinutes),
    maxAdvanceDays: String(initial.maxAdvanceDays),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const saver = useSaver();

  const check = (key: keyof typeof v, min: number, max: number, unit: string) => {
    const n = Number(v[key]);
    return v[key].trim() !== "" && Number.isInteger(n) && n >= min && n <= max
      ? undefined
      : `Enter ${min}–${max} ${unit}.`;
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const e1 = check("minNoticeHours", 0, 336, "hours");
    const e2 = check("bufferMinutes", 0, 120, "minutes");
    const e3 = check("maxAdvanceDays", 1, 365, "days");
    if (e1) errs.minNoticeHours = e1;
    if (e2) errs.bufferMinutes = e2;
    if (e3) errs.maxAdvanceDays = e3;
    setErrors(errs);
    if (Object.keys(errs).length) return;
    await saver.run(
      () =>
        saveSettings({
          minNoticeHours: Number(v.minNoticeHours),
          bufferMinutes: Number(v.bufferMinutes),
          slotIntervalMinutes: Number(v.slotIntervalMinutes),
          maxAdvanceDays: Number(v.maxAdvanceDays),
        }),
      "Settings saved. The booking page uses them right away.",
    );
  };

  const num = (key: keyof typeof v) => ({
    inputMode: "numeric" as const,
    value: v[key],
    invalid: !!errors[key],
    onChange: (e: ChangeEvent<HTMLInputElement>) => setV({ ...v, [key]: e.target.value.replace(/\D/g, "") }),
  });

  return (
    <Panel title="Booking rules" description="These apply at every location.">
      <form onSubmit={submit} noValidate>
        <div className="grid gap-6 md:grid-cols-2">
          <Field
            id="st-notice"
            label="Minimum notice (hours)"
            hint="How soon before a session athletes can book it. Also the cancellation cutoff."
            error={errors.minNoticeHours}
          >
            {(a) => <TextInput {...a} {...num("minNoticeHours")} />}
          </Field>
          <Field
            id="st-buffer"
            label="Buffer between sessions (minutes)"
            hint="Kept free before and after every session, including travel between gyms."
            error={errors.bufferMinutes}
          >
            {(a) => <TextInput {...a} {...num("bufferMinutes")} />}
          </Field>
          <Field id="st-interval" label="Start times every" hint="E.g. every 30 minutes: 4:00, 4:30, 5:00…">
            {(a) => (
              <Select
                {...a}
                value={v.slotIntervalMinutes}
                onChange={(e) => setV({ ...v, slotIntervalMinutes: e.target.value })}
              >
                {[15, 30, 45, 60].map((n) => (
                  <option key={n} value={n}>
                    {n} minutes
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field id="st-advance" label="Book up to (days ahead)" error={errors.maxAdvanceDays}>
            {(a) => <TextInput {...a} {...num("maxAdvanceDays")} />}
          </Field>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <Button type="submit" size="sm" disabled={saver.busy}>
            Save settings
          </Button>
          <SaveMessage message={saver.message} />
        </div>
      </form>
    </Panel>
  );
}

/** Development helpers. Not part of the real product. */
function DevTools() {
  const saver = useSaver();

  const addSamples = () =>
    saver.run(async () => {
      // Book the next few open times so the calendar has something to show.
      const picks: { packageId: string; locationId: string; athletes: number }[] = [
        { packageId: "light", locationId: "prolab", athletes: 1 },
        { packageId: "assessment", locationId: "south-meridian-ymca", athletes: 1 },
        { packageId: "elite", locationId: "west-boise-ymca", athletes: 3 },
      ];
      let made = 0;
      for (const [i, p] of picks.entries()) {
        const [slot] = await getAvailableSlots({ packageId: p.packageId, locationId: p.locationId });
        if (!slot) continue;
        await completeCheckout({
          packageId: p.packageId,
          locationId: p.locationId,
          start: slot.start,
          customer: { name: `Sample Parent ${i + 1}`, email: `sample${i + 1}@example.com`, phone: "(208) 555-0100" },
          athletes: Array.from({ length: p.athletes }, (_, j) => ({
            name: `Sample Athlete ${String.fromCharCode(65 + j)}`,
            age: 12 + j,
            skillLevel: "intermediate" as const,
          })),
          notes: "Sample booking created from the admin dev tools.",
        });
        made++;
      }
      if (made === 0) throw new Error("No open times to book.");
    }, "Sample bookings added. See the Calendar tab.");

  return (
    <Panel
      title="Test tools (dev only)"
      description="For trying the site out. These buttons disappear once real data is connected."
    >
      {/* TODO: Supabase — remove this panel. */}
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" variant="secondary" onClick={addSamples} disabled={saver.busy}>
          Add 3 sample bookings
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={saver.busy}
          onClick={() => {
            if (
              window.confirm(
                "Erase all test bookings, customers and schedule changes in this browser, and restore the sample schedule?",
              )
            ) {
              void saver.run(async () => resetMockDb(), "All test data reset.");
            }
          }}
        >
          Reset all test data
        </Button>
        <SaveMessage message={saver.message} />
      </div>
    </Panel>
  );
}
