import { describe, expect, it } from "vitest";
import { bringingAnswer, emptyDetails, normalizePhone, validateDetails, type DetailsDraft } from "./validation";

const ONE = { athletesMin: 1, athletesMax: 1 };
const ELITE = { athletesMin: 1, athletesMax: 4 };

const valid = (): DetailsDraft => ({
  parentName: "Pat Parent",
  email: "pat@example.com",
  phone: "208-555-0100",
  athletes: [{ name: "Sam", age: "12", skillLevel: "beginner" }],
  notes: "",
  bringingOthers: "",
  bringingNote: "",
});

describe("validateDetails", () => {
  it("accepts a complete form", () => {
    expect(validateDetails(valid(), ONE)).toEqual({});
  });

  it("flags every empty required field", () => {
    const e = validateDetails(emptyDetails(), ONE);
    expect(Object.keys(e).sort()).toEqual(
      ["athletes.0.age", "athletes.0.name", "athletes.0.skillLevel", "email", "parentName", "phone"].sort(),
    );
  });

  it("checks email and phone format", () => {
    const e = validateDetails({ ...valid(), email: "pat@", phone: "555-0100" }, ONE);
    expect(e.email).toMatch(/valid email/);
    expect(e.phone).toMatch(/10-digit/);
  });

  it("checks age range", () => {
    const d = valid();
    d.athletes[0].age = "2";
    expect(validateDetails(d, ONE)["athletes.0.age"]).toBeDefined();
    d.athletes[0].age = "12.5";
    expect(validateDetails(d, ONE)["athletes.0.age"]).toBeDefined();
  });

  it("limits athlete count per package", () => {
    const d = valid();
    d.athletes = ["A1", "A2"].map((name) => ({ name, age: "13", skillLevel: "intermediate" as const }));
    expect(validateDetails(d, ONE).athleteCount).toBeDefined();
    expect(validateDetails(d, ELITE)).toEqual({});
  });

  it("requires distinct athlete names", () => {
    const d = valid();
    d.athletes = [d.athletes[0], { ...d.athletes[0], name: "sam" }];
    expect(validateDetails(d, ELITE)["athletes.1.name"]).toMatch(/different/);
  });
});

describe("normalizePhone", () => {
  it("formats US numbers", () => {
    expect(normalizePhone("2085550100")).toBe("(208) 555-0100");
    expect(normalizePhone("+1 (208) 555-0100")).toBe("(208) 555-0100");
    expect(normalizePhone("555-0100")).toBeNull();
  });
});

describe("one athlete per booking, on every package", () => {
  const withAthletes = (n: number): DetailsDraft => ({
    ...valid(),
    athletes: Array.from({ length: n }, (_, i) => ({ name: `Player ${i + 1}`, age: "12", skillLevel: "beginner" as const })),
  });

  it("accepts one athlete", () => {
    expect(validateDetails(withAthletes(1), ONE)).toEqual({});
  });

  it("refuses a second athlete", () => {
    expect(validateDetails(withAthletes(2), ONE).athleteCount).toMatch(/1 athlete/);
  });
});

describe('"Planning to bring anyone to train with you?"', () => {
  it("is optional", () => {
    expect(validateDetails({ ...valid(), bringingOthers: "" }, ONE)).toEqual({});
    expect(bringingAnswer({ bringingOthers: "", bringingNote: "" })).toEqual({ bringingOthers: null, bringingNote: "" });
  });

  it("saves yes with the note, and no without one", () => {
    expect(bringingAnswer({ bringingOthers: "yes", bringingNote: "  2: Jake and Mia " })).toEqual({
      bringingOthers: true,
      bringingNote: "2: Jake and Mia",
    });
    expect(bringingAnswer({ bringingOthers: "no", bringingNote: "left over" })).toEqual({ bringingOthers: false, bringingNote: "" });
  });

  it("keeps the note under 300 characters", () => {
    expect(validateDetails({ ...valid(), bringingOthers: "yes", bringingNote: "x".repeat(301) }, ONE).bringingNote).toBeDefined();
    expect(validateDetails({ ...valid(), bringingOthers: "yes", bringingNote: "x".repeat(300) }, ONE)).toEqual({});
  });
});
