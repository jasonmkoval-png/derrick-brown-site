import type { Package } from "@/lib/types";

/**
 * Training packages. This is the single source of package info for the site.
 * Later this becomes the `packages` table in Supabase.
 *
 * Every price is shown with "+ applicable fees".
 *
 * TODO: Derrick to approve the short descriptions for Light, Standard and
 * Elite (only the Assessment description came from him).
 */
export const PACKAGES: Package[] = [
  {
    id: "assessment",
    name: "Assessment & Evaluation",
    description:
      "45 minutes of skill work to assess the athlete's current skills, with specific feedback and guidance.",
    note: "Best starting point for new and younger athletes",
    athletesMin: 1,
    athletesMax: 1,
    sessions: 1,
    sessionMinutes: 45,
    priceCents: 20_00,
    active: true,
    sortOrder: 1,
  },
  {
    id: "light",
    name: "Light Package",
    description:
      "Five one-on-one sessions. Develop foundational skills and build a strong base for the future.",
    athletesMin: 1,
    athletesMax: 1,
    sessions: 5,
    sessionMinutes: 60,
    priceCents: 180_00,
    badge: "Recommended",
    highlight: true,
    active: true,
    sortOrder: 2,
  },
  {
    id: "standard",
    name: "Standard Package",
    description:
      "Ten one-on-one sessions. Build on a strong foundation and develop the skills that will take you to the next level.",
    athletesMin: 1,
    athletesMax: 1,
    sessions: 10,
    sessionMinutes: 75,
    priceCents: 350_00,
    active: true,
    sortOrder: 3,
  },
  {
    id: "elite",
    name: "Elite Package",
    description:
      "Twelve sessions for up to four athletes training together. Train with others and commit to long-term development.",
    note: "Small-group training",
    athletesMin: 1,
    athletesMax: 4,
    sessions: 12,
    // TODO: Elite Package source info says both "60 minute session length"
    // and "Session Length: 75 minutes." Using 75 min until Derrick confirms.
    sessionMinutes: 75,
    // Note: $350 / 12 = $29.17 per session; the site displays "$29/ea" as given.
    priceCents: 350_00,
    valueTag: "Best value",
    active: true,
    sortOrder: 4,
  },
];
