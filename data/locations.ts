import type { Location } from "@/lib/types";

/**
 * Gyms where Derrick trains. These are the starting values; Derrick will be
 * able to add, edit or deactivate gyms in /admin (Phase 6).
 * Later this becomes the `locations` table in Supabase.
 */
export const LOCATIONS: Location[] = [
  {
    id: "prolab",
    name: "Prolab Basketball Facility",
    street: "2007 S Saturn Way #1102",
    city: "Boise",
    state: "ID",
    zip: "83709",
    active: true,
    sortOrder: 1,
  },
  {
    id: "south-meridian-ymca",
    name: "Tomlinson South Meridian YMCA",
    street: "5155 S Hillsdale Ave",
    city: "Meridian",
    state: "ID",
    zip: "83642",
    active: true,
    sortOrder: 2,
  },
  {
    id: "west-boise-ymca",
    name: "West Boise YMCA",
    street: "5959 N Discovery Wy",
    city: "Boise",
    state: "ID",
    zip: "83713",
    active: true,
    sortOrder: 3,
  },
];
