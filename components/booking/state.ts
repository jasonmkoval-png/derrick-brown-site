import type { Package, Slot } from "@/lib/types";
import { emptyAthlete, emptyDetails, validateDetails, type DetailsDraft } from "@/lib/validation";

export const STEPS = [
  { id: "package", label: "Package" },
  { id: "location", label: "Location" },
  { id: "time", label: "Date & time" },
  { id: "details", label: "Details" },
  { id: "review", label: "Review & pay" },
] as const;

export type StepId = (typeof STEPS)[number]["id"];

export type BookingDraft = {
  step: StepId;
  packageId: string | null;
  locationId: string | null;
  slot: Slot | null;
  details: DetailsDraft;
};

export type Action =
  | { type: "package"; pkg: Package }
  | { type: "location"; locationId: string }
  | { type: "slot"; slot: Slot | null }
  | { type: "details"; details: DetailsDraft }
  | { type: "go"; step: StepId }
  | { type: "reset"; packageId?: string | null };

export function initialDraft(packageId: string | null = null): BookingDraft {
  return {
    step: packageId ? "location" : "package",
    packageId,
    locationId: null,
    slot: null,
    details: emptyDetails(),
  };
}

export function reducer(state: BookingDraft, action: Action): BookingDraft {
  switch (action.type) {
    case "package": {
      const changed = action.pkg.id !== state.packageId;
      const athletes = state.details.athletes.slice(0, action.pkg.athletesMax);
      return {
        ...state,
        packageId: action.pkg.id,
        // Different session length -> previously chosen time may not fit.
        slot: changed ? null : state.slot,
        details: { ...state.details, athletes: athletes.length ? athletes : [emptyAthlete()] },
        step: "location",
      };
    }
    case "location":
      return {
        ...state,
        locationId: action.locationId,
        slot: action.locationId === state.locationId ? state.slot : null,
        step: "time",
      };
    case "slot":
      return { ...state, slot: action.slot, step: action.slot ? "details" : "time" };
    case "details":
      return { ...state, details: action.details };
    case "go":
      return { ...state, step: action.step };
    case "reset":
      return initialDraft(action.packageId ?? null);
  }
}

/** Furthest step the athlete may open, given what's filled in. */
export function canOpen(step: StepId, d: BookingDraft, pkg: Package | null): boolean {
  switch (step) {
    case "package":
      return true;
    case "location":
      return !!pkg;
    case "time":
      return !!pkg && !!d.locationId;
    case "details":
      return !!pkg && !!d.locationId && !!d.slot;
    case "review":
      return !!pkg && !!d.locationId && !!d.slot && Object.keys(validateDetails(d.details, pkg)).length === 0;
  }
}

// ------------------------------------------------ keep the draft on refresh

const DRAFT_KEY = "coach-derrick:booking-draft";

export function loadDraft(): BookingDraft | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as BookingDraft;
    if (!(d && typeof d === "object" && "step" in d && d.details)) return null;
    // A draft saved before a new field was added gets that field's starting value.
    return { ...d, details: { ...emptyDetails(), ...d.details } };
  } catch {
    return null;
  }
}

export function saveDraft(d: BookingDraft): void {
  try {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(d));
  } catch {
    // Storage unavailable: the flow still works, it just won't survive a refresh.
  }
}

export function clearDraft(): void {
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch {}
}
