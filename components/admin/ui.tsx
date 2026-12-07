"use client";

import { useState, type ReactNode } from "react";
import { DataError } from "@/lib/data";

/** Bordered section with a title. */
export function Panel({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="border border-line bg-surface">
      <header className="flex flex-col gap-3 border-b border-line p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
        <div>
          <h2 className="font-display text-2xl font-bold uppercase tracking-wide">{title}</h2>
          {description && <p className="mt-1 max-w-2xl text-sm text-fg-muted">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
      </header>
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  );
}

/** Small text-style button used in lists (Edit, Delete…). */
export function LinkButton({
  children,
  onClick,
  tone = "default",
  label,
}: {
  children: ReactNode;
  onClick: () => void;
  tone?: "default" | "danger";
  /** Fuller name for screen readers, e.g. "Delete Monday 4–8 PM". */
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`text-xs font-semibold uppercase tracking-[0.14em] underline decoration-line-strong underline-offset-4 transition-colors ${
        tone === "danger" ? "text-danger/90 hover:text-danger" : "text-fg-muted hover:text-primary"
      }`}
    >
      {children}
    </button>
  );
}

export function StatusPill({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.16em] ${
        active ? "bg-success/15 text-success" : "bg-surface-raised text-fg-subtle"
      }`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${active ? "bg-success" : "bg-fg-subtle"}`} />
      {active ? "Active" : "Inactive"}
    </span>
  );
}

export function Checkbox({
  checked,
  onChange,
  children,
  id,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  children: ReactNode;
  id?: string;
}) {
  return (
    <label htmlFor={id} className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-fg">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 cursor-pointer accent-[var(--color-primary)]"
      />
      {children}
    </label>
  );
}

/**
 * Runs a save action and tracks its message. Shows DataError messages as-is;
 * anything else gets a generic message.
 */
export function useSaver() {
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function run(action: () => Promise<unknown>, success?: string): Promise<boolean> {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      if (success) setMessage({ tone: "success", text: success });
      return true;
    } catch (err) {
      setMessage({
        tone: "error",
        text: err instanceof DataError ? err.message : "Something went wrong. Please try again.",
      });
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { run, busy, message, clear: () => setMessage(null) };
}

export function SaveMessage({ message }: { message: { tone: "error" | "success"; text: string } | null }) {
  if (!message) return <p role="status" className="sr-only" />;
  return (
    <p
      role={message.tone === "error" ? "alert" : "status"}
      className={`text-sm ${message.tone === "error" ? "text-danger" : "text-success"}`}
    >
      {message.text}
    </p>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="border border-dashed border-line-strong p-5 text-sm text-fg-subtle">{children}</p>;
}
