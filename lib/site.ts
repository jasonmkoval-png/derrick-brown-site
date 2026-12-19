import { SHOWN_FAQS } from "@/data/faq";
import { SHOWN_TESTIMONIALS } from "@/data/testimonials";

/**
 * Site-wide settings: name, navigation and the Virtual Programs link.
 */

export const SITE = {
  name: "The Code Performance",
  tagline: "", // Footer line under the logo; leave empty to hide it.
  region: "Boise, Meridian & Kuna, Idaho",
  description:
    "In-person basketball skills training in Boise, Meridian and Kuna, Idaho. Footwork, shooting, ball handling and basketball IQ — built from the ground up.",
} as const;

/**
 * The Code: Virtual (free virtual programs). Defaults to the copy served from this
 * site's public/programs/ folder. Set NEXT_PUBLIC_VIRTUAL_PROGRAMS_URL to
 * point somewhere else (e.g. its own domain) without touching code.
 */
export const VIRTUAL_PROGRAMS_URL =
  process.env.NEXT_PUBLIC_VIRTUAL_PROGRAMS_URL || "/programs/index.html";

/**
 * Public address of this site, used for search engines and link previews.
 * Set NEXT_PUBLIC_SITE_URL on Vercel (e.g. https://coachderrick.com).
 * On Vercel previews it falls back to the deployment's own address.
 */
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
  "http://localhost:3000";

export type NavItem = {
  label: string;
  href: string;
  /** Plain <a> instead of Next <Link>: needed for the virtual programs' static pages. */
  external?: boolean;
  /** Small tag after the label, e.g. "Soon". Remove it when the page is ready. */
  tag?: string;
};

/**
 * Things that decide whether a link is shown. Build it with navContext();
 * tests pass their own.
 */
export type NavContext = {
  /** At least one blog post is live (see lib/blog/public.ts). */
  blog: boolean;
  /** At least one testimonial is shown (see data/testimonials.ts). */
  testimonials: boolean;
  /** At least one FAQ has an answer (see data/faq.ts). */
  faq: boolean;
};

export const navContext = (showBlog: boolean): NavContext => ({
  blog: showBlog,
  testimonials: SHOWN_TESTIMONIALS.length > 0,
  faq: SHOWN_FAQS.length > 0,
});

/**
 * Every menu link, defined once. `show` hides a link when it has nothing to
 * show; links without it are always listed.
 */
export const NAV_LINKS = {
  packages: { label: "Packages", href: "/#packages" },
  approach: { label: "Approach", href: "/#approach" },
  locations: { label: "Locations", href: "/#locations" },
  virtual: { label: "The Code: Virtual", href: VIRTUAL_PROGRAMS_URL, external: true, tag: "Soon" },
  about: { label: "About Derrick", href: "/#about" },
  testimonials: { label: "Testimonials", href: "/#testimonials", show: (c: NavContext) => c.testimonials },
  faq: { label: "FAQ", href: "/#faq", show: (c: NavContext) => c.faq },
  blog: { label: "Blog", href: "/blog", show: (c: NavContext) => c.blog },
  signin: { label: "Sign In", href: "/account" },
} satisfies Record<string, NavItem & { show?: (c: NavContext) => boolean }>;

export type NavKey = keyof typeof NAV_LINKS;

/**
 * The header's dropdown menus, in order. To move a link to another menu,
 * move its name from one `items` list to the other. A menu whose links are
 * all hidden is not shown.
 */
export const NAV_GROUPS: { title: string; items: NavKey[] }[] = [
  { title: "Training", items: ["packages", "approach", "locations", "virtual"] },
  { title: "About", items: ["about", "testimonials", "faq", "blog"] },
];

/** Links shown on their own in the header, next to "Book a session". */
export const NAV_STANDALONE: NavKey[] = ["signin"];

/** The footer's "Explore" list, in its own order. */
export const FOOTER_LINKS: NavKey[] = [
  "about", "approach", "testimonials", "packages", "locations", "faq", "blog", "signin", "virtual",
];

export type NavGroup = { title: string; items: NavItem[] };

/** The links from `keys` that are shown, as plain items. */
export const navLinks = (keys: NavKey[], ctx: NavContext): NavItem[] =>
  keys.flatMap((key) => {
    const link: NavItem & { show?: (c: NavContext) => boolean } = NAV_LINKS[key];
    if (link.show && !link.show(ctx)) return [];
    const { label, href, external, tag } = link;
    return [{ label, href, ...(external ? { external } : {}), ...(tag ? { tag } : {}) }];
  });

/** The header menus with hidden links removed, and empty menus left out. */
export const navGroups = (ctx: NavContext, groups = NAV_GROUPS): NavGroup[] =>
  groups
    .map((g) => ({ title: g.title, items: navLinks(g.items, ctx) }))
    .filter((g) => g.items.length > 0);

/** Footer list. `showBlog` is true when at least one post is live. */
export const navItems = (showBlog: boolean): NavItem[] => navLinks(FOOTER_LINKS, navContext(showBlog));

export const BOOK_HREF = "/book";

/**
 * Where the "Contact" button goes. For now it scrolls to the Contact block in
 * the footer. Once Derrick picks how he wants to be reached, swap it, e.g.
 * "mailto:derrick@example.com" or "tel:+12085551234".
 */
export const CONTACT_HREF = "#contact";
