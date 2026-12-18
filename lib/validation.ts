import type { Package, SkillLevel } from "./types";

export const SKILL_LEVELS: { value: SkillLevel; label: string }[] = [
  { value: "beginner", label: "Beginner — learning the fundamentals" },
  { value: "intermediate", label: "Intermediate — plays on a team" },
  { value: "advanced", label: "Advanced — competitive / varsity level or higher" },
];

export type AthleteDraft = { name: string; age: string; skillLevel: SkillLevel | "" };

export type DetailsDraft = {
  parentName: string;
  email: string;
  phone: string;
  athletes: AthleteDraft[];
  notes: string;
  /** "Planning to bring anyone to train with you?" (optional; "" = not answered). */
  bringingOthers: "" | "yes" | "no";
  /** How many and their names (optional, only asked after "yes"). */
  bringingNote: string;
};

export const NOTES_MAX = 500;
export const BRINGING_NOTE_MAX = 300;

/** The "bringing anyone?" answer as saved: true / false, or null if not answered. */
export function bringingAnswer(d: Pick<DetailsDraft, "bringingOthers" | "bringingNote">): {
  bringingOthers: boolean | null;
  bringingNote: string;
} {
  const bringingOthers = d.bringingOthers === "yes" ? true : d.bringingOthers === "no" ? false : null;
  return { bringingOthers, bringingNote: bringingOthers ? d.bringingNote.trim() : "" };
}

export const emptyAthlete = (): AthleteDraft => ({ name: "", age: "", skillLevel: "" });

export const emptyDetails = (): DetailsDraft => ({
  parentName: "",
  email: "",
  phone: "",
  athletes: [emptyAthlete()],
  notes: "",
  bringingOthers: "",
  bringingNote: "",
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** US phone: 10 digits, optional leading 1, any punctuation. */
export function normalizePhone(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  const ten = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  if (ten.length !== 10) return null;
  return `(${ten.slice(0, 3)}) ${ten.slice(3, 6)}-${ten.slice(6)}`;
}

export type DetailsErrors = Partial<Record<string, string>>;

/**
 * Field keys: parentName, email, phone, notes, athleteCount,
 * athletes.<i>.name, athletes.<i>.age, athletes.<i>.skillLevel
 */
export function validateDetails(d: DetailsDraft, pkg: Pick<Package, "athletesMin" | "athletesMax">): DetailsErrors {
  const e: DetailsErrors = {};

  if (d.parentName.trim().length < 2) e.parentName = "Enter the parent or guardian's full name.";
  if (!d.email.trim()) e.email = "Enter an email address.";
  else if (!EMAIL_RE.test(d.email.trim())) e.email = "Enter a valid email, like name@example.com.";
  if (!d.phone.trim()) e.phone = "Enter a phone number.";
  else if (!normalizePhone(d.phone)) e.phone = "Enter a 10-digit US phone number.";

  if (d.athletes.length < pkg.athletesMin || d.athletes.length > pkg.athletesMax) {
    e.athleteCount =
      pkg.athletesMax === 1 ? "This package is for 1 athlete." : `Choose ${pkg.athletesMin}–${pkg.athletesMax} athletes.`;
  }

  const seen = new Set<string>();
  d.athletes.forEach((a, i) => {
    const name = a.name.trim();
    if (name.length < 2) e[`athletes.${i}.name`] = "Enter the athlete's name.";
    else if (seen.has(name.toLowerCase())) e[`athletes.${i}.name`] = "Each athlete needs a different name.";
    seen.add(name.toLowerCase());

    const age = Number(a.age);
    if (!a.age.trim()) e[`athletes.${i}.age`] = "Enter the athlete's age.";
    else if (!Number.isInteger(age) || age < 4 || age > 99) e[`athletes.${i}.age`] = "Enter an age from 4 to 99.";

    if (!a.skillLevel) e[`athletes.${i}.skillLevel`] = "Choose a skill level.";
  });

  if (d.notes.length > NOTES_MAX) e.notes = `Keep notes under ${NOTES_MAX} characters.`;
  if ((d.bringingNote ?? "").length > BRINGING_NOTE_MAX)
    e.bringingNote = `Keep this under ${BRINGING_NOTE_MAX} characters.`;
  return e;
}
