"use client";

import { useState } from "react";
import { setAttendance } from "@/lib/data";
import { SaveMessage, useSaver } from "./ui";

/**
 * "Attended: [ ] Save" in a calendar session's details. How many athletes
 * actually came, for Derrick's records only: it changes no price, credit or
 * anything the customer sees. Leave it empty and save to clear it.
 */
export function AttendanceEditor({
  session,
  attended,
  label,
}: {
  session: { bookingId: string } | { adminSessionId: string };
  attended: number | null | undefined;
  /** Who the session is for, for screen readers. */
  label: string;
}) {
  const saver = useSaver();
  const saved = attended == null ? "" : String(attended);
  const [value, setValue] = useState(saved);
  const id = `attended-${"bookingId" in session ? session.bookingId : session.adminSessionId}`;

  const save = () => {
    const n = value.trim() === "" ? null : Number(value);
    void saver.run(() => setAttendance(session, n), "Saved.");
  };

  return (
    <div className="border-t border-line pt-3">
      <div className="flex items-center gap-2">
        <label htmlFor={id} className="text-fg">
          Attended
          <span className="sr-only"> ({label})</span>
        </label>
        <input
          id={id}
          inputMode="numeric"
          maxLength={2}
          value={value}
          placeholder="—"
          onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
          }}
          className="h-8 w-12 border border-line-strong bg-canvas px-2 text-center text-sm text-fg"
        />
        <button
          type="button"
          onClick={save}
          disabled={saver.busy || value === saved}
          className="text-xs font-semibold uppercase tracking-[0.14em] text-fg underline decoration-line-strong underline-offset-4 hover:text-primary disabled:no-underline disabled:opacity-50"
        >
          Save
        </button>
      </div>
      <p className="mt-1 text-[0.65rem] text-fg-subtle">How many athletes came. Your records only.</p>
      <SaveMessage message={saver.message} />
    </div>
  );
}
