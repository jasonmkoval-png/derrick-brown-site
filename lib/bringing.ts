/**
 * The optional "Planning to bring anyone to train with you?" answer, as
 * Derrick reads it in his new-booking email and the admin calendar:
 * "Yes (Jake and Mia)", "Yes", "No" or "Not answered".
 */
export function bringingLine(bringing: boolean | null | undefined, note: string | null | undefined): string {
  if (bringing === true) return note?.trim() ? `Yes (${note.trim()})` : "Yes";
  if (bringing === false) return "No";
  return "Not answered";
}
