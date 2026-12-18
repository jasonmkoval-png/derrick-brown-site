import { describe, expect, it } from "vitest";
import type { Package } from "@/lib/types";
import { emptyAthlete } from "@/lib/validation";
import { initialDraft, reducer } from "./state";

const pkg = (id: string): Package => ({
  id,
  name: id,
  description: "",
  athletesMin: 1,
  athletesMax: 1,
  sessions: 4,
  sessionMinutes: 60,
  priceCents: 20000,
  active: true,
  sortOrder: 1,
});

describe("booking form: one athlete", () => {
  it("starts with one athlete", () => {
    const d = reducer(initialDraft(), { type: "package", pkg: pkg("light") });
    expect(d.details.athletes).toHaveLength(1);
    expect(d.details.bringingOthers).toBe("");
  });

  it("trims a form that somehow holds more athletes down to one on choosing a package", () => {
    let d = reducer(initialDraft(), { type: "package", pkg: pkg("light") });
    d = reducer(d, { type: "details", details: { ...d.details, athletes: [1, 2, 3].map(() => emptyAthlete()) } });
    d = reducer(d, { type: "package", pkg: pkg("elite") });
    expect(d.details.athletes).toHaveLength(1);
  });

  it("keeps the bringing-anyone answer when switching packages", () => {
    let d = reducer(initialDraft(), { type: "package", pkg: pkg("light") });
    d = reducer(d, { type: "details", details: { ...d.details, bringingOthers: "yes", bringingNote: "Jake" } });
    d = reducer(d, { type: "package", pkg: pkg("standard") });
    expect(d.details).toMatchObject({ bringingOthers: "yes", bringingNote: "Jake" });
  });
});
