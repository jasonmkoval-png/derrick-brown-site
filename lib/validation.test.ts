import { describe, expect, it } from "vitest";
import { emptyDetails, normalizePhone, validateDetails, type DetailsDraft } from "./validation";

const ONE = { athletesMin: 1, athletesMax: 1 };
const ELITE = { athletesMin: 1, athletesMax: 4 };

const valid = (): DetailsDraft => ({
  parentName: "Pat Parent",
  email: "pat@example.com",
  phone: "208-555-0100",
  athletes: [{ name: "Sam", age: "12", skillLevel: "beginner" }],
  notes: "",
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

describe("athletes on the paid packages (Light, Standard, Elite: 1 to 4, same price)", () => {
  const PAID = { athletesMin: 1, athletesMax: 4 };
  const withAthletes = (n: number): DetailsDraft => ({
    ...valid(),
    athletes: Array.from({ length: n }, (_, i) => ({ name: `Player ${i + 1}`, age: "12", skillLevel: "beginner" as const })),
  });

  it.each([1, 2, 3, 4])("accepts %i athlete(s)", (n) => {
    expect(validateDetails(withAthletes(n), PAID)).toEqual({});
  });

  it("refuses a 5th athlete", () => {
    expect(validateDetails(withAthletes(5), PAID).athleteCount).toMatch(/1–4/);
  });

  it("the free assessment is for 1 athlete", () => {
    expect(validateDetails(withAthletes(2), ONE).athleteCount).toMatch(/1 athlete/);
  });
});
