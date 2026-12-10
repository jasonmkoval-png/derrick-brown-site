import { describe, expect, it } from "vitest";
import { emptyGymRequest, parseGymRequest, validateGymRequest } from "./gym-request";

const good = {
  ...emptyGymRequest(),
  name: "Pat Parent",
  email: "pat@example.com",
  phone: "208-555-0123",
  gymName: "Kuna High School",
  gymAddress: "Kuna, ID",
};

describe("gym request", () => {
  it("accepts a complete request with optional fields empty", () => {
    expect(validateGymRequest(good)).toEqual({});
  });

  it("flags missing and invalid fields", () => {
    const e = validateGymRequest({ ...emptyGymRequest(), email: "nope", phone: "123" });
    expect(Object.keys(e).sort()).toEqual(["email", "gymAddress", "gymName", "name", "phone"]);
  });

  it("limits long text", () => {
    expect(validateGymRequest({ ...good, notes: "x".repeat(1001) }).notes).toBeDefined();
  });

  it("parses only string fields", () => {
    expect(parseGymRequest({ ...good, extra: 1 })).toEqual(good);
    expect(parseGymRequest({ ...good, name: 42 })).toBeNull();
    expect(parseGymRequest(null)).toBeNull();
  });
});
