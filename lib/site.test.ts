import { describe, expect, it } from "vitest";
import {
  NAV_GROUPS,
  NAV_LINKS,
  NAV_STANDALONE,
  VIRTUAL_PROGRAMS_URL,
  navGroups,
  navItems,
  navLinks,
  type NavContext,
} from "./site";

const all: NavContext = { blog: true, testimonials: true, faq: true };
const none: NavContext = { blog: false, testimonials: false, faq: false };

const titles = (ctx: NavContext) => navGroups(ctx).map((g) => g.title);
const labels = (ctx: NavContext, title: string) =>
  navGroups(ctx).find((g) => g.title === title)?.items.map((i) => i.label);

describe("header menus", () => {
  it("groups the links into Training and About", () => {
    expect(titles(all)).toEqual(["Training", "About"]);
    expect(labels(all, "Training")).toEqual(["Packages", "Approach", "Locations", "The Code: Virtual"]);
    expect(labels(all, "About")).toEqual(["About Derrick", "Testimonials", "FAQ", "Blog"]);
  });

  it("keeps Sign In on its own", () => {
    expect(navLinks(NAV_STANDALONE, all)).toEqual([{ label: "Sign In", href: "/account" }]);
    const grouped = navGroups(all).flatMap((g) => g.items.map((i) => i.label));
    expect(grouped).not.toContain("Sign In");
  });

  it("keeps The Code: Virtual's Soon tag and full page load", () => {
    const virtual = navGroups(all)[0].items.find((i) => i.label === "The Code: Virtual");
    expect(virtual).toEqual({
      label: "The Code: Virtual",
      href: VIRTUAL_PROGRAMS_URL,
      external: true,
      tag: "Soon",
    });
  });

  it("hides Testimonials, FAQ and Blog when they have nothing to show", () => {
    expect(labels(none, "About")).toEqual(["About Derrick"]);
    expect(labels({ ...none, faq: true }, "About")).toEqual(["About Derrick", "FAQ"]);
    expect(labels({ ...none, blog: true }, "About")).toEqual(["About Derrick", "Blog"]);
    expect(labels({ ...none, testimonials: true }, "About")).toEqual(["About Derrick", "Testimonials"]);
  });

  it("leaves out a menu whose links are all hidden", () => {
    const groups = [
      { title: "Training", items: NAV_GROUPS[0].items },
      { title: "Extras", items: ["testimonials", "faq", "blog"] as const },
    ].map((g) => ({ title: g.title, items: [...g.items] }));
    expect(navGroups(none, groups).map((g) => g.title)).toEqual(["Training"]);
    expect(navGroups(all, groups).map((g) => g.title)).toEqual(["Training", "Extras"]);
  });

  it("lists every link exactly once across the menus and standalone links", () => {
    const used = [...NAV_GROUPS.flatMap((g) => g.items), ...NAV_STANDALONE];
    expect(new Set(used).size).toBe(used.length);
    expect([...used].sort()).toEqual(Object.keys(NAV_LINKS).sort());
  });

  it("keeps every link pointing where it did before", () => {
    const hrefs = Object.fromEntries(
      [...navGroups(all).flatMap((g) => g.items), ...navLinks(NAV_STANDALONE, all)].map((i) => [i.label, i.href]),
    );
    expect(hrefs).toEqual({
      Packages: "/#packages",
      Approach: "/#approach",
      Locations: "/#locations",
      "The Code: Virtual": VIRTUAL_PROGRAMS_URL,
      "About Derrick": "/#about",
      Testimonials: "/#testimonials",
      FAQ: "/#faq",
      Blog: "/blog",
      "Sign In": "/account",
    });
  });
});

describe("footer list", () => {
  it("keeps the old order", () => {
    expect(navItems(true).map((i) => i.href).filter((h) => h !== "/#testimonials" && h !== "/#faq")).toEqual([
      "/#about",
      "/#approach",
      "/#packages",
      "/#locations",
      "/blog",
      "/account",
      VIRTUAL_PROGRAMS_URL,
    ]);
  });

  it("hides the blog until a post is live", () => {
    expect(navItems(false).map((i) => i.href)).not.toContain("/blog");
  });
});
