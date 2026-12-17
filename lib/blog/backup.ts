import { parsePost, type BlogInput } from "./post";

/**
 * A copy of the post being written, kept on this device until it is saved.
 * Phones often close a tab in the background (e.g. while picking a photo).
 */
const KEY = "coach-derrick:blog-backup";

export type Backup = { draft: BlogInput };

export function writeBackup(draft: BlogInput): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ draft }));
  } catch {
    // Storage is full or blocked: writing still works, just without a backup.
  }
}

export function readBackup(): Backup | null {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as { draft?: BlogInput } | null;
    const draft = parsePost(raw?.draft); // checked and cleaned, like any other input
    return draft && { draft };
  } catch {
    return null;
  }
}

export function clearBackup(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
