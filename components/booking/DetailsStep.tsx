"use client";

import { forwardRef, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Alert, Field, Select, TextArea, TextInput } from "@/components/ui/form";
import type { Package } from "@/lib/types";
import {
  emptyAthlete,
  NOTES_MAX,
  SKILL_LEVELS,
  validateDetails,
  type AthleteDraft,
  type DetailsDraft,
  type DetailsErrors,
} from "@/lib/validation";
import { StepShell } from "./StepShell";

type Props = {
  pkg: Package;
  value: DetailsDraft;
  onChange: (d: DetailsDraft) => void;
  onContinue: () => void;
  onBack: () => void;
};

/** DOM id for a field key like "athletes.0.name". */
const fieldId = (key: string) => `f-${key.replace(/\./g, "-")}`;

export const DetailsStep = forwardRef<HTMLHeadingElement, Props>(function DetailsStep(
  { pkg, value, onChange, onContinue, onBack },
  ref,
) {
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [submitted, setSubmitted] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);

  const errors: DetailsErrors = validateDetails(value, pkg);
  const show = (key: string) => (submitted || touched.has(key) ? errors[key] : undefined);
  const touch = (key: string) => setTouched((t) => (t.has(key) ? t : new Set(t).add(key)));
  const errorKeys = Object.keys(errors);

  const set = (patch: Partial<DetailsDraft>) => onChange({ ...value, ...patch });
  const setAthlete = (i: number, patch: Partial<AthleteDraft>) =>
    set({ athletes: value.athletes.map((a, j) => (j === i ? { ...a, ...patch } : a)) });
  const setCount = (n: number) => {
    const athletes = value.athletes.slice(0, n);
    while (athletes.length < n) athletes.push(emptyAthlete());
    set({ athletes });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (errorKeys.length === 0) {
      onContinue();
      return;
    }
    // Move focus to the error summary so keyboard/screen-reader users hear it.
    requestAnimationFrame(() => summaryRef.current?.focus());
  };

  const multi = pkg.athletesMax > 1;

  return (
    <StepShell ref={ref} title="Your details" intro="We'll send booking details and updates to this contact.">
      <form noValidate onSubmit={submit} className="space-y-10">
        {submitted && errorKeys.length > 0 && (
          <div ref={summaryRef} tabIndex={-1} className="focus:outline-none">
            <Alert tone="error" title={`Please fix ${errorKeys.length} ${errorKeys.length === 1 ? "field" : "fields"}`}>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {errorKeys.map((k) => (
                  <li key={k}>
                    <a href={`#${fieldId(k)}`} className="underline underline-offset-2 hover:text-fg">
                      {errors[k]}
                    </a>
                  </li>
                ))}
              </ul>
            </Alert>
          </div>
        )}

        {/* Contact */}
        <fieldset className="space-y-5">
          <legend className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">Parent / guardian</legend>
          <Field id={fieldId("parentName")} label="Full name" error={show("parentName")}>
            {(a) => (
              <TextInput
                {...a}
                autoComplete="name"
                value={value.parentName}
                invalid={!!show("parentName")}
                onChange={(e) => set({ parentName: e.target.value })}
                onBlur={() => touch("parentName")}
              />
            )}
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id={fieldId("email")} label="Email" error={show("email")}>
              {(a) => (
                <TextInput
                  {...a}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={value.email}
                  invalid={!!show("email")}
                  onChange={(e) => set({ email: e.target.value })}
                  onBlur={() => touch("email")}
                />
              )}
            </Field>
            <Field id={fieldId("phone")} label="Mobile phone" error={show("phone")}>
              {(a) => (
                <TextInput
                  {...a}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="(208) 555-0100"
                  value={value.phone}
                  invalid={!!show("phone")}
                  onChange={(e) => set({ phone: e.target.value })}
                  onBlur={() => touch("phone")}
                />
              )}
            </Field>
          </div>
        </fieldset>

        {/* Athletes */}
        <fieldset className="space-y-5">
          <legend className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">
            {multi ? "Athletes" : "Athlete"}
          </legend>

          {multi && (
            <Field
              id={fieldId("athleteCount")}
              label="Number of athletes"
              hint={`The ${pkg.name} is the same price for ${pkg.athletesMin} to ${pkg.athletesMax} athletes.`}
              error={show("athleteCount")}
            >
              {(a) => (
                <Select {...a} value={value.athletes.length} onChange={(e) => setCount(Number(e.target.value))}>
                  {Array.from({ length: pkg.athletesMax - pkg.athletesMin + 1 }, (_, i) => pkg.athletesMin + i).map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? "athlete" : "athletes"}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          )}

          {value.athletes.map((athlete, i) => {
            const k = (f: string) => `athletes.${i}.${f}`;
            return (
              <div key={i} className={multi ? "border border-line bg-surface p-5 sm:p-6" : ""}>
                {multi && <p className="mb-4 font-display text-lg font-bold uppercase tracking-wide">Athlete {i + 1}</p>}
                <div className="grid gap-5 sm:grid-cols-[1fr_7rem]">
                  <Field id={fieldId(k("name"))} label="Athlete name" error={show(k("name"))}>
                    {(a) => (
                      <TextInput
                        {...a}
                        value={athlete.name}
                        invalid={!!show(k("name"))}
                        onChange={(e) => setAthlete(i, { name: e.target.value })}
                        onBlur={() => touch(k("name"))}
                      />
                    )}
                  </Field>
                  <Field id={fieldId(k("age"))} label="Age" error={show(k("age"))}>
                    {(a) => (
                      <TextInput
                        {...a}
                        inputMode="numeric"
                        maxLength={2}
                        value={athlete.age}
                        invalid={!!show(k("age"))}
                        onChange={(e) => setAthlete(i, { age: e.target.value.replace(/\D/g, "") })}
                        onBlur={() => touch(k("age"))}
                      />
                    )}
                  </Field>
                </div>
                <Field id={fieldId(k("skillLevel"))} label="Skill level" error={show(k("skillLevel"))} className="mt-5">
                  {(a) => (
                    <Select
                      {...a}
                      value={athlete.skillLevel}
                      invalid={!!show(k("skillLevel"))}
                      onChange={(e) => setAthlete(i, { skillLevel: e.target.value as AthleteDraft["skillLevel"] })}
                      onBlur={() => touch(k("skillLevel"))}
                    >
                      <option value="">Choose…</option>
                      {SKILL_LEVELS.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
              </div>
            );
          })}
        </fieldset>

        {/* Notes */}
        <Field
          id={fieldId("notes")}
          label="Goals or notes for Derrick"
          optional
          hint={`Anything that helps him plan, e.g. position, goals, injuries. ${value.notes.length}/${NOTES_MAX}`}
          error={show("notes")}
        >
          {(a) => (
            <TextArea
              {...a}
              value={value.notes}
              invalid={!!show("notes")}
              onChange={(e) => set({ notes: e.target.value })}
              onBlur={() => touch("notes")}
            />
          )}
        </Field>

        <div className="flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
          <Button variant="ghost" onClick={onBack}>
            ← Back
          </Button>
          <Button type="submit" arrow>
            Review booking
          </Button>
        </div>
      </form>
    </StepShell>
  );
});
