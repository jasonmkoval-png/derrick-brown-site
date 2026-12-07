"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Select, Spinner, TextInput } from "@/components/ui/form";
import { deleteBlockedTime, getBlockedTimes, getBookings, getLocations, saveBlockedTime } from "@/lib/data";
import { useAsync, useDataVersion } from "@/lib/hooks";
import { addDays, formatShortDate, formatTime, isValidDate, toLocalDate, zonedTimeToUtc } from "@/lib/time";
import type { BlockedTime, Location } from "@/lib/types";
import { Checkbox, Empty, LinkButton, Panel, SaveMessage, useSaver } from "./ui";

export function TimeOffTab() {
  const version = useDataVersion();
  const today = toLocalDate(new Date());
  const data = useAsync(
    async () => ({
      // Only time off that hasn't ended yet.
      blocked: (await getBlockedTimes()).filter((b) => Date.parse(b.end) > Date.now()),
      locations: await getLocations({ includeInactive: true }),
      // Look a year ahead for bookings that clash with time off.
      bookings: await getBookings({ fromDate: today, toDate: addDays(today, 366) }),
    }),
    [version, today],
  );
  if (!data.data)
    return (
      <div role="status" className="flex items-center gap-3 text-fg-muted">
        <Spinner /> Loading…
      </div>
    );
  const { blocked: upcoming, locations, bookings } = data.data;

  return (
    <div className="space-y-8">
      <Panel
        title="Block off time"
        description="Vacations, tournaments, anything that makes you unavailable. Blocked time is removed from the booking page. Existing bookings are not cancelled automatically."
      >
        <BlockForm locations={locations} />
      </Panel>

      <Panel title="Upcoming time off">
        {upcoming.length === 0 ? (
          <Empty>No time off scheduled.</Empty>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {upcoming.map((b) => (
              <BlockRow
                key={b.id}
                block={b}
                locations={locations}
                clashes={
                  bookings.filter(
                    (x) =>
                      (b.locationId === null || b.locationId === x.booking.locationId) &&
                      Date.parse(x.booking.start) < Date.parse(b.end) &&
                      Date.parse(x.booking.end) > Date.parse(b.start),
                  ).length
                }
              />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function describe(b: BlockedTime) {
  const start = new Date(b.start);
  const end = new Date(b.end);
  const allDay = formatTime(start) === "12:00 AM" && formatTime(end) === "12:00 AM";
  if (allDay) {
    const lastDay = toLocalDate(new Date(end.getTime() - 1));
    const firstDay = toLocalDate(start);
    return firstDay === lastDay
      ? `${formatShortDate(start)} (all day)`
      : `${formatShortDate(start)} – ${formatShortDate(zonedTimeToUtc(lastDay, "12:00"))} (all day)`;
  }
  return toLocalDate(start) === toLocalDate(end)
    ? `${formatShortDate(start)}, ${formatTime(start)} – ${formatTime(end)}`
    : `${formatShortDate(start)} ${formatTime(start)} – ${formatShortDate(end)} ${formatTime(end)}`;
}

function BlockRow({ block, locations, clashes }: { block: BlockedTime; locations: Location[]; clashes: number }) {
  const saver = useSaver();
  const where = block.locationId ? locations.find((l) => l.id === block.locationId)?.name : "All locations";
  const label = describe(block);
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 py-3">
      <div>
        <p className="font-semibold">{label}</p>
        <p className="text-sm text-fg-muted">
          {where}
          {block.reason ? ` · ${block.reason}` : ""}
        </p>
        {clashes > 0 && (
          <p className="mt-1 text-sm text-danger">
            {clashes} booked {clashes === 1 ? "session falls" : "sessions fall"} in this time. Cancel or move{" "}
            {clashes === 1 ? "it" : "them"} from the Calendar tab.
          </p>
        )}
        <SaveMessage message={saver.message} />
      </div>
      <LinkButton
        tone="danger"
        label={`Remove time off ${label}`}
        onClick={() => window.confirm(`Remove time off: ${label}?`) && saver.run(() => deleteBlockedTime(block.id))}
      >
        Remove
      </LinkButton>
    </li>
  );
}

function BlockForm({ locations }: { locations: Location[] }) {
  const today = toLocalDate(new Date());
  const [locationId, setLocationId] = useState<string>("all");
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [allDay, setAllDay] = useState(true);
  const [fromTime, setFromTime] = useState("16:00");
  const [toTime, setToTime] = useState("18:00");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const saver = useSaver();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!isValidDate(fromDate)) errs.from = "Pick a start date.";
    if (!isValidDate(toDate)) errs.to = "Pick an end date.";
    if (!errs.from && !errs.to && toDate < fromDate) errs.to = "End date can't be before the start date.";
    let start = "";
    let end = "";
    if (!errs.from && !errs.to) {
      start = zonedTimeToUtc(fromDate, allDay ? "00:00" : fromTime).toISOString();
      end = allDay
        ? zonedTimeToUtc(addDays(toDate, 1), "00:00").toISOString()
        : zonedTimeToUtc(toDate, toTime).toISOString();
      if (Date.parse(end) <= Date.parse(start)) errs.toTime = "End must be after start.";
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const ok = await saver.run(
      () =>
        saveBlockedTime({
          locationId: locationId === "all" ? null : locationId,
          start,
          end,
          reason: reason.trim() || undefined,
        }),
      "Time off saved.",
    );
    if (ok) setReason("");
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div className="grid gap-5 md:grid-cols-2">
        <Field id="bk-loc" label="Where">
          {(a) => (
            <Select {...a} value={locationId} onChange={(e) => setLocationId(e.target.value)}>
              <option value="all">All locations</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field id="bk-reason" label="Reason" optional hint="Only you see this.">
          {(a) => (
            <TextInput
              {...a}
              value={reason}
              maxLength={80}
              placeholder="e.g. Tournament"
              onChange={(e) => setReason(e.target.value)}
            />
          )}
        </Field>
      </div>
      <Checkbox id="bk-allday" checked={allDay} onChange={setAllDay}>
        All day
      </Checkbox>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Field id="bk-from" label="From date" error={errors.from}>
          {(a) => (
            <TextInput
              {...a}
              type="date"
              min={today}
              value={fromDate}
              invalid={!!errors.from}
              onChange={(e) => {
                setFromDate(e.target.value);
                if (toDate < e.target.value) setToDate(e.target.value);
              }}
            />
          )}
        </Field>
        {!allDay && (
          <Field id="bk-from-time" label="From time">
            {(a) => (
              <TextInput {...a} type="time" step={900} value={fromTime} onChange={(e) => setFromTime(e.target.value)} />
            )}
          </Field>
        )}
        <Field id="bk-to" label="To date" error={errors.to}>
          {(a) => (
            <TextInput
              {...a}
              type="date"
              min={fromDate}
              value={toDate}
              invalid={!!errors.to}
              onChange={(e) => setToDate(e.target.value)}
            />
          )}
        </Field>
        {!allDay && (
          <Field id="bk-to-time" label="To time" error={errors.toTime}>
            {(a) => (
              <TextInput
                {...a}
                type="time"
                step={900}
                value={toTime}
                invalid={!!errors.toTime}
                onChange={(e) => setToTime(e.target.value)}
              />
            )}
          </Field>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" size="sm" disabled={saver.busy}>
          Block this time
        </Button>
        <SaveMessage message={saver.message} />
      </div>
    </form>
  );
}
