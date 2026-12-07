"use client";

import { useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/form";
import { useIsClient } from "@/lib/hooks";
import { AvailabilityTab } from "./AvailabilityTab";
import { CalendarTab } from "./CalendarTab";
import { LocationsTab } from "./LocationsTab";
import { SettingsTab } from "./SettingsTab";
import { TimeOffTab } from "./TimeOffTab";

const TABS = [
  { id: "calendar", label: "Calendar", Component: CalendarTab },
  { id: "availability", label: "Availability", Component: AvailabilityTab },
  { id: "time-off", label: "Time off", Component: TimeOffTab },
  { id: "locations", label: "Locations", Component: LocationsTab },
  { id: "settings", label: "Settings", Component: SettingsTab },
] as const;
type TabId = (typeof TABS)[number]["id"];

/*
 * MOCK "sign-in". This does NOT protect anything: anyone who opens /admin
 * can click through. It only exists so the page has the shape of a real
 * admin area.
 * TODO: Supabase — require Supabase Auth and an admin role (checked on the
 * server, e.g. in proxy.ts or the page), and block writes with Row Level
 * Security so only Derrick can change availability.
 */
const SESSION_KEY = "coach-derrick:admin-dev-session";
const sessionListeners = new Set<() => void>();
const readSession = () => {
  try {
    return sessionStorage.getItem(SESSION_KEY) === "1";
  } catch {
    return false;
  }
};
function setSession(on: boolean) {
  try {
    if (on) sessionStorage.setItem(SESSION_KEY, "1");
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {}
  sessionListeners.forEach((l) => l());
}
function useDevSession() {
  return useSyncExternalStore(
    (cb) => {
      sessionListeners.add(cb);
      return () => sessionListeners.delete(cb);
    },
    readSession,
    () => false,
  );
}

export function AdminApp() {
  const isClient = useIsClient();
  const signedIn = useDevSession();

  if (!isClient) {
    return (
      <div role="status" className="flex items-center gap-3 text-fg-muted">
        <Spinner /> Loading…
      </div>
    );
  }
  if (!signedIn) return <DevGate />;
  return <Dashboard />;
}

function DevGate() {
  return (
    <div className="max-w-lg border border-line bg-surface p-8">
      <h2 className="font-display text-3xl font-bold uppercase tracking-wide">Admin sign-in</h2>
      <p className="mt-3 text-fg-muted">
        Real sign-in isn&rsquo;t connected yet. In this development preview, anyone can open the dashboard.
      </p>
      <Button className="mt-8" arrow onClick={() => setSession(true)}>
        Enter as Derrick (dev only)
      </Button>
    </div>
  );
}

function Dashboard() {
  const [tab, setTab] = useState<TabId>("calendar");
  const active = TABS.find((t) => t.id === tab)!;

  // Arrow keys move between tabs (standard tab-list keyboard pattern).
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = TABS.findIndex((t) => t.id === tab);
    const next =
      e.key === "ArrowRight"
        ? (i + 1) % TABS.length
        : e.key === "ArrowLeft"
          ? (i - 1 + TABS.length) % TABS.length
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? TABS.length - 1
              : -1;
    if (next < 0) return;
    e.preventDefault();
    setTab(TABS[next].id);
    document.getElementById(`tab-${TABS[next].id}`)?.focus();
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line">
        <div
          role="tablist"
          aria-label="Admin sections"
          onKeyDown={onKeyDown}
          className="-mb-px flex gap-1 overflow-x-auto"
        >
          {TABS.map((t) => {
            const selected = t.id === tab;
            return (
              <button
                key={t.id}
                id={`tab-${t.id}`}
                role="tab"
                type="button"
                aria-selected={selected}
                aria-controls={`panel-${t.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setTab(t.id)}
                className={`whitespace-nowrap border-b-2 px-4 py-3 text-xs font-semibold uppercase tracking-[0.16em] transition-colors ${
                  selected ? "border-primary text-fg" : "border-transparent text-fg-subtle hover:text-fg-muted"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => setSession(false)}
          className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-fg-subtle underline underline-offset-4 hover:text-fg-muted"
        >
          Leave admin
        </button>
      </div>

      <div
        id={`panel-${active.id}`}
        role="tabpanel"
        aria-labelledby={`tab-${active.id}`}
        tabIndex={0}
        className="mt-8 focus:outline-none"
      >
        <active.Component />
      </div>
    </div>
  );
}
