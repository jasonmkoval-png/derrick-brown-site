"use client";

import { forwardRef, useState } from "react";
import { Badge } from "@/components/ui/primitives";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/form";
import { athletesLabel, directionsUrl, fullAddress, isFree, perSessionLabel, priceLabel, sessionsLabel } from "@/lib/format";
import type { Location, Package } from "@/lib/types";
import { ChoiceCard, StepShell } from "./StepShell";

// ------------------------------------------------------------- 1. Package

export const PackageStep = forwardRef<
  HTMLHeadingElement,
  { packages: Package[]; selectedId: string | null; onSelect: (pkg: Package) => void }
>(function PackageStep({ packages, selectedId, onSelect }, ref) {
  const [choice, setChoice] = useState(selectedId);
  const [error, setError] = useState(false);
  const pkg = packages.find((p) => p.id === choice) ?? null;

  return (
    <StepShell
      ref={ref}
      title="Choose a package"
      intro="New to training with Derrick? The free Assessment & Evaluation is the best place to start."
      actions={
        <>
          <span />
          <Button
            arrow
            onClick={() => {
              if (pkg) onSelect(pkg);
              else setError(true);
            }}
          >
            Continue
          </Button>
        </>
      }
    >
      <fieldset aria-describedby={error && !pkg ? "pkg-error" : undefined}>
        <legend className="sr-only">Training package</legend>
        <div className="grid gap-3">
          {packages.map((p) => {
            const per = perSessionLabel(p);
            return (
              <ChoiceCard
                key={p.id}
                name="package"
                value={p.id}
                checked={choice === p.id}
                onChange={(v) => {
                  setChoice(v);
                  setError(false);
                }}
              >
                <span className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                  <span>
                    <span className="flex flex-wrap items-center gap-3">
                      <span className="font-display text-2xl font-bold uppercase leading-none tracking-wide">{p.name}</span>
                      {p.badge && <Badge>{p.badge}</Badge>}
                    </span>
                    <span className="mt-2 block text-sm text-fg-muted">
                      {athletesLabel(p)} · {sessionsLabel(p)} · {p.sessionMinutes} min each
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block font-display text-3xl font-bold leading-none">{priceLabel(p.priceCents)}</span>
                    <span className="mt-1 block text-xs text-fg-subtle">
                      {isFree(p) ? "One per client" : `${per ? `${per} · ` : ""}+ applicable fees`}
                    </span>
                  </span>
                </span>
                <span className="mt-3 block text-sm leading-relaxed text-fg-subtle">{p.description}</span>
              </ChoiceCard>
            );
          })}
        </div>
      </fieldset>
      {error && !pkg && (
        <p id="pkg-error" role="alert" className="mt-4 text-sm text-danger">
          Choose a package to continue.
        </p>
      )}
    </StepShell>
  );
});

// ------------------------------------------------------------ 2. Location

export const LocationStep = forwardRef<
  HTMLHeadingElement,
  {
    locations: Location[];
    selectedId: string | null;
    onSelect: (locationId: string) => void;
    onBack: () => void;
  }
>(function LocationStep({ locations, selectedId, onSelect, onBack }, ref) {
  const [choice, setChoice] = useState(selectedId && locations.some((l) => l.id === selectedId) ? selectedId : null);
  const [error, setError] = useState(false);

  return (
    <StepShell
      ref={ref}
      title="Choose a gym"
      intro="Pick the location that works best for you. You'll see Derrick's open times there next."
      actions={
        <>
          <Button variant="ghost" onClick={onBack}>
            ← Back
          </Button>
          <Button
            arrow
            onClick={() => {
              if (choice) onSelect(choice);
              else setError(true);
            }}
          >
            Continue
          </Button>
        </>
      }
    >
      {locations.length === 0 ? (
        <Alert tone="info" title="No gyms are open for booking right now">
          Please check back soon. {/* TODO: Derrick's email/phone */}
        </Alert>
      ) : (
        <fieldset aria-describedby={error && !choice ? "loc-error" : undefined}>
          <legend className="sr-only">Training location</legend>
          <div className="grid gap-3">
            {locations.map((l) => (
              <ChoiceCard
                key={l.id}
                name="location"
                value={l.id}
                checked={choice === l.id}
                onChange={(v) => {
                  setChoice(v);
                  setError(false);
                }}
              >
                <span className="text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-primary">{l.city}</span>
                <span className="mt-1 block font-display text-2xl font-bold uppercase leading-tight tracking-wide">
                  {l.name}
                </span>
                <span className="mt-1 block text-sm text-fg-muted">{fullAddress(l)}</span>
                <a
                  href={directionsUrl(l)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="relative mt-3 inline-block text-xs font-semibold uppercase tracking-[0.14em] text-fg-muted underline decoration-line-strong underline-offset-4 hover:text-primary"
                >
                  Map<span className="sr-only"> for {l.name} (opens in a new tab)</span> ↗
                </a>
              </ChoiceCard>
            ))}
          </div>
        </fieldset>
      )}
      {error && !choice && (
        <p id="loc-error" role="alert" className="mt-4 text-sm text-danger">
          Choose a gym to continue.
        </p>
      )}
    </StepShell>
  );
});
