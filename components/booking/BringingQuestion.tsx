"use client";

import { useId } from "react";
import { Field, TextArea } from "@/components/ui/form";
import { BRINGING_NOTE_MAX, type DetailsDraft } from "@/lib/validation";

type Value = Pick<DetailsDraft, "bringingOthers" | "bringingNote">;

/**
 * Optional question: "Planning to bring anyone to train with you?" Yes / No,
 * then (after Yes) how many and their names. Teammates train at no extra
 * cost; this just lets Derrick plan. Used on the booking Details step and
 * when booking a remaining session from /account.
 */
export function BringingQuestion({
  value,
  onChange,
  error,
  onBlurNote,
}: {
  value: Value;
  onChange: (v: Value) => void;
  error?: string;
  onBlurNote?: () => void;
}) {
  const id = useId();
  const choices = [
    { v: "yes", label: "Yes" },
    { v: "no", label: "No" },
  ] as const;

  return (
    <fieldset className="space-y-4">
      <legend className="text-sm font-medium text-fg">
        Planning to bring anyone to train with you? <span className="font-normal text-fg-subtle">(optional)</span>
      </legend>
      <p className="text-sm text-fg-muted">Teammates train at no extra cost. This just helps Derrick plan the session.</p>
      <div className="flex gap-6">
        {choices.map((c) => (
          <label key={c.v} className="flex cursor-pointer items-center gap-2 text-sm text-fg">
            <input
              type="radio"
              name={`${id}-bringing`}
              value={c.v}
              checked={value.bringingOthers === c.v}
              onChange={() => onChange({ ...value, bringingOthers: c.v })}
              className="h-5 w-5 accent-primary"
            />
            {c.label}
          </label>
        ))}
      </div>
      {value.bringingOthers === "yes" && (
        <Field
          id={`${id}-note`}
          label="How many, and their names?"
          optional
          hint={`${value.bringingNote.length}/${BRINGING_NOTE_MAX}`}
          error={error}
        >
          {(a) => (
            <TextArea
              {...a}
              rows={2}
              value={value.bringingNote}
              invalid={!!error}
              placeholder="e.g. 2 teammates: Jake and Mia"
              onChange={(e) => onChange({ ...value, bringingNote: e.target.value })}
              onBlur={onBlurNote}
            />
          )}
        </Field>
      )}
    </fieldset>
  );
}
