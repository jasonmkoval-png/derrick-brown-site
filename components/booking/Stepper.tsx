"use client";

import { STEPS, type StepId } from "./state";

export function Stepper({
  current,
  canOpen,
  onGo,
}: {
  current: StepId;
  canOpen: (step: StepId) => boolean;
  onGo: (step: StepId) => void;
}) {
  const index = STEPS.findIndex((s) => s.id === current);

  return (
    <nav aria-label="Booking progress">
      {/* Phones: compact text + bar */}
      <div className="sm:hidden">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-fog">
          Step {index + 1} of {STEPS.length}
          <span className="text-chalk"> · {STEPS[index].label}</span>
        </p>
        <div className="mt-3 h-1 bg-line" aria-hidden="true">
          <div
            className="h-full bg-gold transition-[width] duration-500 ease-out-expo"
            style={{ width: `${((index + 1) / STEPS.length) * 100}%` }}
          />
        </div>
      </div>

      {/* Tablet & desktop: full list */}
      <ol className="hidden grid-cols-5 gap-2 sm:grid">
        {STEPS.map((s, i) => {
          const done = i < index;
          const isCurrent = i === index;
          const clickable = !isCurrent && canOpen(s.id);
          const content = (
            <>
              <span
                className={`h-1 w-full transition-colors duration-500 ${done || isCurrent ? "bg-gold" : "bg-line"}`}
                aria-hidden="true"
              />
              <span className="mt-3 flex items-center gap-2 text-[0.7rem] font-semibold uppercase tracking-[0.16em]">
                <span className={isCurrent ? "text-gold" : done ? "text-chalk" : "text-fog"}>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className={isCurrent ? "text-chalk" : done ? "text-mist" : "text-fog"}>{s.label}</span>
                {done && <span className="sr-only">(completed)</span>}
              </span>
            </>
          );
          return (
            <li key={s.id} aria-current={isCurrent ? "step" : undefined}>
              {clickable ? (
                <button
                  type="button"
                  onClick={() => onGo(s.id)}
                  className="flex w-full flex-col items-start text-left transition-opacity hover:opacity-80"
                >
                  {content}
                </button>
              ) : (
                <div className="flex flex-col items-start">{content}</div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
