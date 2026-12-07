import type { ComponentProps, ReactNode } from "react";

const control =
  "block w-full border bg-canvas px-4 py-3 text-base text-fg placeholder:text-fg-subtle/70 transition-colors duration-200 focus:outline-none focus-visible:outline-none focus:border-primary disabled:opacity-50";

function controlClasses(invalid: boolean) {
  return `${control} ${invalid ? "border-danger" : "border-line-strong hover:border-fg-muted/50"}`;
}

type FieldProps = {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  optional?: boolean;
  className?: string;
  children: (a11y: {
    id: string;
    "aria-invalid": boolean | undefined;
    "aria-describedby": string | undefined;
  }) => ReactNode;
};

/** Label + control + hint + inline error, wired up for screen readers. */
export function Field({ id, label, error, hint, optional, className = "", children }: FieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 flex items-baseline justify-between gap-3 text-sm font-medium text-fg">
        <span>{label}</span>
        {optional && <span className="text-xs font-normal text-fg-subtle">Optional</span>}
      </label>
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": [hintId, errorId].filter(Boolean).join(" ") || undefined,
      })}
      {hint && !error && (
        <p id={hintId} className="mt-2 text-xs text-fg-subtle">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-2 flex items-start gap-1.5 text-sm text-danger">
          <svg aria-hidden="true" viewBox="0 0 16 16" className="mt-0.5 h-3.5 w-3.5 shrink-0" fill="currentColor">
            <path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1Zm-.75 3.5h1.5v4.5h-1.5V4.5Zm0 6h1.5V12h-1.5v-1.5Z" />
          </svg>
          {error}
        </p>
      )}
    </div>
  );
}

export function TextInput({ invalid = false, className = "", ...props }: ComponentProps<"input"> & { invalid?: boolean }) {
  return <input className={`${controlClasses(invalid)} ${className}`} {...props} />;
}

export function TextArea({ invalid = false, className = "", ...props }: ComponentProps<"textarea"> & { invalid?: boolean }) {
  return <textarea className={`${controlClasses(invalid)} min-h-28 resize-y ${className}`} {...props} />;
}

export function Select({ invalid = false, className = "", children, ...props }: ComponentProps<"select"> & { invalid?: boolean }) {
  return (
    <div className="relative">
      <select className={`${controlClasses(invalid)} appearance-none pr-10 ${className}`} {...props}>
        {children}
      </select>
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        className="pointer-events-none absolute right-4 top-1/2 h-3 w-3 -translate-y-1/2 text-fg-muted"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="m3 6 5 5 5-5" />
      </svg>
    </div>
  );
}

/** Message box for errors / notices. */
export function Alert({
  tone = "error",
  title,
  children,
  id,
}: {
  tone?: "error" | "info" | "success";
  title?: string;
  children?: ReactNode;
  id?: string;
}) {
  const styles = {
    error: "border-danger/50 bg-danger/10",
    info: "border-line-strong bg-surface",
    success: "border-success/50 bg-success/10",
  }[tone];
  return (
    <div id={id} role={tone === "error" ? "alert" : "status"} tabIndex={-1} className={`border p-4 sm:p-5 ${styles} focus:outline-none`}>
      {title && <p className="font-semibold text-fg">{title}</p>}
      {children && <div className={`text-sm leading-relaxed text-fg-muted ${title ? "mt-1" : ""}`}>{children}</div>}
    </div>
  );
}

export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`animate-spin ${className}`} fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
