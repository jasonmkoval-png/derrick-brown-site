import { normalizePhone } from "./validation";

/**
 * The "request a different gym" form (/request-gym). Shared by the form in
 * the browser and the server route, so both check the same rules.
 */
export type GymRequestDraft = {
  name: string;
  email: string;
  phone: string;
  gymName: string;
  gymAddress: string;
  preferredTimes: string;
  notes: string;
};

export const emptyGymRequest = (): GymRequestDraft => ({
  name: "",
  email: "",
  phone: "",
  gymName: "",
  gymAddress: "",
  preferredTimes: "",
  notes: "",
});

export const GYM_REQUEST_LIMITS = {
  name: 120,
  email: 254,
  gymName: 160,
  gymAddress: 300,
  preferredTimes: 500,
  notes: 1000,
} as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type GymRequestErrors = Partial<Record<keyof GymRequestDraft, string>>;

export function validateGymRequest(d: GymRequestDraft): GymRequestErrors {
  const e: GymRequestErrors = {};
  const L = GYM_REQUEST_LIMITS;
  if (d.name.trim().length < 2) e.name = "Enter your name.";
  else if (d.name.length > L.name) e.name = "That name is too long.";
  if (!d.email.trim()) e.email = "Enter an email address.";
  else if (!EMAIL_RE.test(d.email.trim()) || d.email.length > L.email) e.email = "Enter a valid email, like name@example.com.";
  if (!d.phone.trim()) e.phone = "Enter a phone number.";
  else if (!normalizePhone(d.phone)) e.phone = "Enter a 10-digit US phone number.";
  if (d.gymName.trim().length < 2) e.gymName = "Enter the gym's name.";
  else if (d.gymName.length > L.gymName) e.gymName = "Keep the gym name shorter.";
  if (d.gymAddress.trim().length < 2) e.gymAddress = "Enter the gym's address or city.";
  else if (d.gymAddress.length > L.gymAddress) e.gymAddress = "Keep the address shorter.";
  if (d.preferredTimes.length > L.preferredTimes) e.preferredTimes = `Keep this under ${L.preferredTimes} characters.`;
  if (d.notes.length > L.notes) e.notes = `Keep notes under ${L.notes} characters.`;
  return e;
}

/** Reads a request body into a draft, or null if its shape is wrong. */
export function parseGymRequest(body: unknown): GymRequestDraft | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const keys: (keyof GymRequestDraft)[] = ["name", "email", "phone", "gymName", "gymAddress", "preferredTimes", "notes"];
  const out = emptyGymRequest();
  for (const k of keys) {
    const v = b[k] ?? "";
    if (typeof v !== "string" || v.length > 2000) return null;
    out[k] = v;
  }
  return out;
}
