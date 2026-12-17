"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/form";
import { isAdminUser, signOut, useAuth } from "@/lib/auth";
import { useIsClient } from "@/lib/hooks";
import { AvailabilityTab } from "./AvailabilityTab";
import { BlogTab } from "./BlogTab";
import { CalendarTab } from "./CalendarTab";
import { LocationsTab } from "./LocationsTab";
import { PaymentsTab } from "./PaymentsTab";
import { RequestsTab } from "./RequestsTab";
import { SettingsTab } from "./SettingsTab";
import { TimeOffTab } from "./TimeOffTab";

const TABS = [
  { id: "calendar", label: "Calendar", Component: CalendarTab },
  { id: "payments", label: "Payments", Component: PaymentsTab },
  { id: "requests", label: "Requests", Component: RequestsTab },
  { id: "availability", label: "Availability", Component: AvailabilityTab },
  { id: "time-off", label: "Time off", Component: TimeOffTab },
  { id: "locations", label: "Locations", Component: LocationsTab },
  { id: "blog", label: "Blog", Component: BlogTab },
  { id: "settings", label: "Settings", Component: SettingsTab },
] as const;
type TabId = (typeof TABS)[number]["id"];

export function AdminApp() {
  const isClient = useIsClient();
  const router = useRouter();
  const { ready, user } = useAuth();

  // Not signed in: go to the sign-in page.
  useEffect(() => {
    if (ready && !user) router.replace("/admin/sign-in");
  }, [ready, user, router]);

  if (!isClient || !ready || !user) {
    return (
      <div role="status" className="flex items-center gap-3 text-fg-muted">
        <Spinner /> Loading…
      </div>
    );
  }
  if (!isAdminUser(user)) return <NotAdmin email={user.email ?? ""} />;
  return <Dashboard />;
}

/** Signed in, but not as Derrick (e.g. a customer's account). */
function NotAdmin({ email }: { email: string }) {
  const router = useRouter();
  return (
    <div className="max-w-lg border border-line bg-surface p-8">
      <h2 className="font-display text-3xl font-bold uppercase tracking-wide">No admin access</h2>
      <p className="mt-3 text-fg-muted">
        You&rsquo;re signed in as {email}, which isn&rsquo;t the admin account.
      </p>
      <Button
        className="mt-8"
        onClick={async () => {
          await signOut();
          router.replace("/admin/sign-in");
        }}
      >
        Sign out
      </Button>
    </div>
  );
}

function Dashboard() {
  const router = useRouter();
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
          onClick={async () => {
            await signOut();
            router.replace("/");
          }}
          className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-fg-subtle underline underline-offset-4 hover:text-fg-muted"
        >
          Sign out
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
