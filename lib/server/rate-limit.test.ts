import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./supabase-admin", () => ({ supabaseAdmin: () => ({}) }));

const { clientIp, scramble } = await import("./rate-limit");

describe("clientIp", () => {
  it("prefers x-real-ip", () => {
    expect(clientIp(new Headers({ "x-real-ip": "1.2.3.4", "x-forwarded-for": "9.9.9.9" }))).toBe("1.2.3.4");
  });
  it("falls back to the first x-forwarded-for address", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "5.6.7.8, 10.0.0.1" }))).toBe("5.6.7.8");
  });
  it("is null when neither header is there", () => {
    expect(clientIp(new Headers())).toBeNull();
  });
});

describe("scramble", () => {
  it("gives the same code for the same email, whatever the capitals or spaces", () => {
    expect(scramble(" Parent@Example.com ")).toBe(scramble("parent@example.com"));
  });
  it("never contains the original value", () => {
    expect(scramble("parent@example.com")).not.toContain("parent");
  });
  it("gives different codes for different values", () => {
    expect(scramble("a@example.com")).not.toBe(scramble("b@example.com"));
  });
});
