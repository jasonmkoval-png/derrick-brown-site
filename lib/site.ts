/**
 * Site-wide settings: name, navigation and the Virtual Programs link.
 */

export const SITE = {
  name: "Coach Derrick",
  tagline: "Do Your Best, Forget the Rest.",
  region: "Boise & Meridian, Idaho",
  description:
    "In-person basketball skills training in Boise and Meridian, Idaho. Footwork, shooting, ball handling and basketball IQ — built from the ground up.",
} as const;

/**
 * THE CODE (free virtual programs). Defaults to the copy served from this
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
  /** Plain <a> instead of Next <Link>: needed for THE CODE's static pages. */
  external?: boolean;
};

export const NAV_ITEMS: NavItem[] = [
  { label: "About", href: "/#about" },
  { label: "Packages", href: "/#packages" },
  { label: "Locations", href: "/#locations" },
  { label: "Virtual Programs", href: VIRTUAL_PROGRAMS_URL, external: true },
];

export const BOOK_HREF = "/book";
