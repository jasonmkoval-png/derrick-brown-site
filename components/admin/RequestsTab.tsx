"use client";

import { Alert, Spinner } from "@/components/ui/form";
import { deleteGymRequest, getGymRequests, setGymRequestStatus } from "@/lib/data";
import { useAsync, useDataVersion } from "@/lib/hooks";
import { formatShortDate, formatTime } from "@/lib/time";
import { Empty, LinkButton, Panel, SaveMessage, useSaver } from "./ui";

/**
 * Requests from the "request a different gym" form (/request-gym).
 * New ones are at the top; mark them handled once you've answered.
 */
export function RequestsTab() {
  const version = useDataVersion();
  const rows = useAsync(() => getGymRequests(), [version]);
  const saver = useSaver();

  if (rows.error) {
    return (
      <Alert title="Couldn't load requests">
        If this is the first time, the gym_requests table may not exist yet: run supabase/add-gym-requests.sql in the
        Supabase SQL Editor. ({String(rows.error)})
      </Alert>
    );
  }
  if (!rows.data)
    return (
      <div role="status" className="flex items-center gap-3 text-fg-muted">
        <Spinner /> Loading…
      </div>
    );

  const open = rows.data.filter((r) => r.status === "new").length;

  return (
    <Panel
      title="Gym requests"
      description={
        <>
          People asking to train at a gym that isn&rsquo;t on the site. {open === 0 ? "Nothing new." : `${open} new.`}{" "}
          Reply by email or phone, then mark it handled. To offer a new gym for booking, add it in the Locations tab.
        </>
      }
    >
      <SaveMessage message={saver.message} />
      {rows.data.length === 0 ? (
        <Empty>No requests yet.</Empty>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {rows.data.map((r) => {
            const isNew = r.status === "new";
            return (
              <li key={r.id} className={`grid gap-3 py-4 text-sm sm:grid-cols-[1fr_auto] ${isNew ? "" : "opacity-60"}`}>
                <div>
                  <p className="font-semibold">
                    {r.gymName} <span className="font-normal text-fg-muted">· {r.gymAddress}</span>
                  </p>
                  <p className="mt-1 break-all text-fg-muted">
                    {r.name} ·{" "}
                    <a className="underline underline-offset-2 hover:text-primary" href={`mailto:${r.email}`}>
                      {r.email}
                    </a>{" "}
                    ·{" "}
                    <a className="underline underline-offset-2 hover:text-primary" href={`tel:${r.phone.replace(/\D/g, "")}`}>
                      {r.phone}
                    </a>
                  </p>
                  {r.preferredTimes && <p className="mt-2 text-fg-muted">Preferred times: {r.preferredTimes}</p>}
                  {r.notes && <p className="mt-1 whitespace-pre-line text-fg-muted">“{r.notes}”</p>}
                </div>
                <div className="flex flex-wrap items-center gap-3 sm:flex-col sm:items-end sm:gap-2">
                  <span
                    className={`px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.16em] ${
                      isNew ? "bg-primary text-on-primary" : "bg-surface-raised text-fg-subtle"
                    }`}
                  >
                    {isNew ? "New" : "Handled"}
                  </span>
                  <span className="text-xs text-fg-subtle">
                    {formatShortDate(r.createdAt)}, {formatTime(r.createdAt)}
                  </span>
                  <LinkButton
                    label={isNew ? `Mark request from ${r.name} handled` : `Mark request from ${r.name} new`}
                    onClick={() => saver.run(() => setGymRequestStatus(r.id, isNew ? "handled" : "new"))}
                  >
                    {isNew ? "Mark handled" : "Mark new"}
                  </LinkButton>
                  <LinkButton
                    tone="danger"
                    label={`Delete request from ${r.name}`}
                    onClick={() =>
                      window.confirm(`Delete the request from ${r.name}? This can't be undone.`) &&
                      saver.run(() => deleteGymRequest(r.id))
                    }
                  >
                    Delete
                  </LinkButton>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
