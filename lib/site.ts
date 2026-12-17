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

/** The menu. `showBlog` is true when at least one post is live (see lib/blog/public.ts). */
export const navItems = (showBlog: boolean): NavItem[] => [
  { label: "About", href: "/#about" },
  { label: "Approach", href: "/#approach" },
  // Only listed when there are testimonials to show (see data/testimonials.ts).
  ...(SHOWN_TESTIMONIALS.length > 0 ? [{ label: "Testimonials", href: "/#testimonials" }] : []),
  { label: "Packages", href: "/#packages" },
  { label: "Locations", href: "/#locations" },
  // Only listed when at least one FAQ has an answer (see data/faq.ts).
  ...(SHOWN_FAQS.length > 0 ? [{ label: "FAQ", href: "/#faq" }] : []),
  // Only listed when at least one blog post is published (admin → Blog).
  ...(showBlog ? [{ label: "Blog", href: "/blog" }] : []),
  { label: "Sign In", href: "/account" },
  { label: "Virtual Programs", href: VIRTUAL_PROGRAMS_URL, external: true, tag: "Soon" },
];

export const BOOK_HREF = "/book";

/**
 * Where the "Contact" button goes. For now it scrolls to the Contact block in
 * the footer. Once Derrick picks how he wants to be reached, swap it, e.g.
 * "mailto:derrick@example.com" or "tel:+12085551234".
 */
export const CONTACT_HREF = "#contact";
