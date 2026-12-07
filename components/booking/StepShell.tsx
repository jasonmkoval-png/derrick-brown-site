"use client";

import { forwardRef, type ReactNode } from "react";

/** Shared frame for each booking step: focusable heading, intro, body, actions. */
export const StepShell = forwardRef<
  HTMLHeadingElement,
  { title: string; intro?: ReactNode; children: ReactNode; actions?: ReactNode }
>(function StepShell({ title, intro, children, actions }, ref) {
  return (
    <section aria-labelledby="step-title">
      <h2 id="step-title" ref={ref} tabIndex={-1} className="display text-4xl focus:outline-none sm:text-5xl">
        {title}
      </h2>
      {intro && <div className="mt-3 max-w-xl text-fg-muted">{intro}</div>}
      <div className="mt-8">{children}</div>
      {actions && (
        <div className="mt-10 flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
          {actions}
        </div>
      )}
    </section>
  );
});

/** A radio option styled as a selectable card. */
export function ChoiceCard({
  name,
  value,
  checked,
  onChange,
  children,
  disabled,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: (value: string) => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <label
      className={`relative flex cursor-pointer gap-4 border p-5 transition-colors duration-200 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary sm:p-6 ${
        checked ? "border-primary bg-surface-raised" : "border-line bg-surface hover:border-line-strong"
      } ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={() => onChange(value)}
        className="sr-only"
      />
      <span
        aria-hidden="true"
        className={`mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full border transition-colors ${
          checked ? "border-primary" : "border-line-strong"
        }`}
      >
        <span className={`h-2.5 w-2.5 rounded-full bg-primary transition-transform duration-200 ${checked ? "scale-100" : "scale-0"}`} />
      </span>
      <span className="min-w-0 flex-1">{children}</span>
    </label>
  );
}
