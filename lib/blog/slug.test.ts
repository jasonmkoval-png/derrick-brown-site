import { describe, expect, it } from "vitest";
import { isValidSlug, SLUG_MAX, slugify } from "./slug";

describe("slugify", () => {
  it("turns a title into a web address", () => {
    expect(slugify("5 Footwork Drills You Can Do at Home!")).toBe("5-footwork-drills-you-can-do-at-home");
    expect(slugify("  Don't  Quit: Shooting & Defense -- ")).toBe("dont-quit-shooting-and-defense");
    expect(slugify("Café José’s tips")).toBe("cafe-joses-tips");
  });
  it("keeps long titles short, without a trailing dash", () => {
    const slug = slugify("word ".repeat(60));
    expect(slug.length).toBeLessThanOrEqual(SLUG_MAX);
    expect(isValidSlug(slug)).toBe(true);
  });
  it("gives nothing when there are no letters or numbers", () => {
    expect(slugify("🏀 !!!")).toBe("");
  });
});

describe("isValidSlug", () => {
  it("accepts only lowercase letters, numbers and single dashes", () => {
    expect(isValidSlug("summer-drills-2")).toBe(true);
    for (const bad of ["", "Summer", "a--b", "-a", "a-", "a b", "../admin", "a/b", "a".repeat(81)]) {
      expect(isValidSlug(bad)).toBe(false);
    }
  });
});
