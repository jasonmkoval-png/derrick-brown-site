"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Spinner, TextInput } from "@/components/ui/form";
import { getBookings, getLocations, saveLocation, setLocationActive } from "@/lib/data";
import { directionsUrl, fullAddress } from "@/lib/format";
import { useAsync, useDataVersion } from "@/lib/hooks";
import { addDays, toLocalDate } from "@/lib/time";
import type { Location } from "@/lib/types";
import { LinkButton, Panel, SaveMessage, StatusPill, useSaver } from "./ui";

export function LocationsTab() {
  const version = useDataVersion();
  const today = toLocalDate(new Date());
  const data = useAsync(
    async () => ({
      locations: await getLocations({ includeInactive: true }),
      upcoming: await getBookings({ fromDate: today, toDate: addDays(today, 366) }),
    }),
    [version, today],
  );
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  if (!data.data)
    return (
      <div role="status" className="flex items-center gap-3 text-fg-muted">
        <Spinner /> Loading…
      </div>
    );
  const { locations, upcoming } = data.data;

  return (
    <Panel
      title="Locations"
      description="Gyms athletes can choose when booking. Deactivating a gym hides it from booking but keeps its history. Note: while data is in test mode, the home page keeps showing the starting gym list."
      actions={
        !adding && (
          <Button
            size="sm"
            onClick={() => {
              setAdding(true);
              setEditing(null);
            }}
          >
            Add location
          </Button>
        )
      }
    >
      {adding && (
        <div className="mb-6">
          <LocationForm onDone={() => setAdding(false)} />
        </div>
      )}
      <ul className="space-y-3">
        {locations.map((l) =>
          editing === l.id ? (
            <li key={l.id}>
              <LocationForm location={l} onDone={() => setEditing(null)} />
            </li>
          ) : (
            <LocationRow
              key={l.id}
              location={l}
              upcomingCount={upcoming.filter((b) => b.booking.locationId === l.id).length}
              onEdit={() => {
                setEditing(l.id);
                setAdding(false);
              }}
            />
          ),
        )}
      </ul>
    </Panel>
  );
}

function LocationRow({
  location: l,
  upcomingCount,
  onEdit,
}: {
  location: Location;
  upcomingCount: number;
  onEdit: () => void;
}) {
  const saver = useSaver();
  return (
    <li
      className={`flex flex-wrap items-start justify-between gap-4 border border-line bg-canvas-alt p-5 ${l.active ? "" : "opacity-70"}`}
    >
      <div>
        <p className="flex flex-wrap items-center gap-3 font-semibold">
          {l.name} <StatusPill active={l.active} />
        </p>
        <p className="mt-1 text-sm text-fg-muted">{fullAddress(l)}</p>
        <a
          href={directionsUrl(l)}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 inline-block text-xs text-fg-subtle underline underline-offset-2 hover:text-primary"
        >
          Check on Google Maps<span className="sr-only"> (opens in a new tab)</span> ↗
        </a>
        {upcomingCount > 0 && (
          <p className="mt-2 text-xs text-fg-muted">
            {upcomingCount} upcoming {upcomingCount === 1 ? "session" : "sessions"} here
          </p>
        )}
        <SaveMessage message={saver.message} />
      </div>
      <div className="flex gap-4">
        <LinkButton label={`Edit ${l.name}`} onClick={onEdit}>
          Edit
        </LinkButton>
        <LinkButton
          tone={l.active ? "danger" : "default"}
          label={`${l.active ? "Deactivate" : "Reactivate"} ${l.name}`}
          onClick={() => {
            const warn =
              l.active && upcomingCount > 0
                ? `\n\n${upcomingCount} upcoming ${upcomingCount === 1 ? "session stays" : "sessions stay"} booked here; cancel ${upcomingCount === 1 ? "it" : "them"} from the Calendar if needed.`
                : "";
            if (!l.active || window.confirm(`Deactivate ${l.name}? Athletes won't be able to book here.${warn}`)) {
              void saver.run(() => setLocationActive(l.id, !l.active));
            }
          }}
        >
          {l.active ? "Deactivate" : "Reactivate"}
        </LinkButton>
      </div>
    </li>
  );
}

function LocationForm({ location, onDone }: { location?: Location; onDone: () => void }) {
  const [v, setV] = useState({
    name: location?.name ?? "",
    street: location?.street ?? "",
    city: location?.city ?? "",
    state: location?.state ?? "ID",
    zip: location?.zip ?? "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const saver = useSaver();
  const set = (k: keyof typeof v) => (e: ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!v.name.trim()) errs.name = "Enter the gym's name.";
    if (!v.street.trim()) errs.street = "Enter the street address.";
    if (!v.city.trim()) errs.city = "Enter the city.";
    if (!/^[A-Za-z]{2}$/.test(v.state.trim())) errs.state = "2 letters, e.g. ID.";
    if (!/^\d{5}(-\d{4})?$/.test(v.zip.trim())) errs.zip = "5-digit ZIP.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const ok = await saver.run(() => saveLocation({ ...v, id: location?.id, active: location?.active ?? true }));
    if (ok) onDone();
  };

  const prefix = location ? `loc-${location.id}` : "loc-new";
  return (
    <form onSubmit={submit} noValidate className="border border-primary/40 bg-canvas-alt p-5">
      <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
        {location ? "Edit location" : "New location"}
      </p>
      <div className="grid gap-5 md:grid-cols-2">
        <Field id={`${prefix}-name`} label="Gym name" error={errors.name}>
          {(a) => <TextInput {...a} value={v.name} invalid={!!errors.name} onChange={set("name")} />}
        </Field>
        <Field id={`${prefix}-street`} label="Street address" error={errors.street}>
          {(a) => (
            <TextInput
              {...a}
              autoComplete="street-address"
              value={v.street}
              invalid={!!errors.street}
              onChange={set("street")}
            />
          )}
        </Field>
      </div>
      <div className="mt-5 grid gap-5 sm:grid-cols-[1fr_6rem_8rem]">
        <Field id={`${prefix}-city`} label="City" error={errors.city}>
          {(a) => <TextInput {...a} value={v.city} invalid={!!errors.city} onChange={set("city")} />}
        </Field>
        <Field id={`${prefix}-state`} label="State" error={errors.state}>
          {(a) => <TextInput {...a} maxLength={2} value={v.state} invalid={!!errors.state} onChange={set("state")} />}
        </Field>
        <Field id={`${prefix}-zip`} label="ZIP" error={errors.zip}>
          {(a) => <TextInput {...a} inputMode="numeric" value={v.zip} invalid={!!errors.zip} onChange={set("zip")} />}
        </Field>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <Button type="submit" size="sm" disabled={saver.busy}>
          {location ? "Save changes" : "Add location"}
        </Button>
        <Button size="sm" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <SaveMessage message={saver.message} />
      </div>
    </form>
  );
}
