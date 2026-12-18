import { describe, expect, it } from "vitest";
import type { Package } from "@/lib/types";
import { emptyAthlete } from "@/lib/validation";
import { initialDraft, reducer } from "./state";

const pkg = (id: string, athletesMax: number): Package => ({
  id,
  name: id,
  description: "",
  athletesMin: 1,
  athletesMax,
  sessions: 4,
  sessionMinutes: 60,
  priceCents: 20000,
  active: true,
  sortOrder: 1,
});

describe("booking form: switching packages", () => {
  it("keeps up to 4 athletes when moving between paid packages", () => {
    let d = reducer(initialDraft(), { type: "package", pkg: pkg("light", 4) });
    d = reducer(d, { type: "details", details: { ...d.details, athletes: [1, 2, 3, 4].map(() => emptyAthlete()) } });
    d = reducer(d, { type: "package", pkg: pkg("elite", 4) });
    expect(d.details.athletes).toHaveLength(4);
  });

  it("trims to 1 athlete for the assessment", () => {
    let d = reducer(initialDraft(), { type: "package", pkg: pkg("standard", 4) });
    d = reducer(d, { type: "details", details: { ...d.details, athletes: [1, 2, 3].map(() => emptyAthlete()) } });
    d = reducer(d, { type: "package", pkg: pkg("assessment", 1) });
    expect(d.details.athletes).toHaveLength(1);
  });
});
