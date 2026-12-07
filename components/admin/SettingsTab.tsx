"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Select, Spinner, TextInput } from "@/components/ui/form";
import { getSettings, saveSettings } from "@/lib/data";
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
