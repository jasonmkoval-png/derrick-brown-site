import { isValidDate } from "@/lib/time";
import { isEmptyDoc, isImagePath, isPostId, sanitizeDoc, type BlogDoc } from "./content";
import { isValidSlug } from "./slug";

export type BlogStatus = "draft" | "published";

/** What the post list needs (everything but the body). */
export type BlogSummary = {
  id: string;
  title: string;
  slug: string;
  summary: string;
  coverPath: string | null;
  status: BlogStatus;
  /** "YYYY-MM-DD" in Boise time, or null for a draft without a date. */
  publishDate: string | null;
  updatedAt: string;
};
export type BlogPost = BlogSummary & { body: BlogDoc };

/** What gets saved. */
export type BlogInput = Omit<BlogPost, "updatedAt">;

export const TITLE_MAX = 160;
export const SUMMARY_MAX = 300;
/** Characters of saved data; about 50 pages of text. Photos don't count. */
export const BODY_MAX = 300_000;

// --------------------------------------------------------- draft or public

/** Draft, scheduled (published with a future date) or live (visitors can see it). */
export function postState(p: Pick<BlogPost, "status" | "publishDate">, today: string): "draft" | "scheduled" | "live" {
  if (p.status !== "published" || !p.publishDate) return "draft";
  return p.publishDate <= today ? "live" : "scheduled";
}

/** Only posts visitors may see, newest first. The database enforces the same rule. */
export function livePosts<T extends Pick<BlogPost, "status" | "publishDate">>(posts: T[], today: string): T[] {
  return posts
    .filter((p) => postState(p, today) === "live")
    .sort((a, b) => b.publishDate!.localeCompare(a.publishDate!));
}

// ------------------------------------------------------------ row mapping

export type BlogRow = {
  id: string;
  title: string;
  slug: string;
  summary: string;
  cover_path: string | null;
  body?: unknown;
  status: BlogStatus;
  publish_date: string | null;
  updated_at: string;
};
export const SUMMARY_COLUMNS = "id, title, slug, summary, cover_path, status, publish_date, updated_at";

export const toSummary = (r: BlogRow): BlogSummary => ({
  id: r.id,
  title: r.title,
  slug: r.slug,
  summary: r.summary,
  coverPath: isImagePath(r.cover_path) ? r.cover_path : null,
  status: r.status,
  publishDate: r.publish_date,
  updatedAt: r.updated_at,
});
export const toPost = (r: BlogRow): BlogPost => ({ ...toSummary(r), body: sanitizeDoc(r.body) });

// -------------------------------------------------------------- validation

export type BlogErrors = Partial<Record<"title" | "slug" | "summary" | "body" | "publishDate", string>>;

/** A draft only needs a title and web address; publishing needs the rest. */
export function validatePost(p: BlogInput): BlogErrors {
  const e: BlogErrors = {};
  if (!p.title.trim()) e.title = "Enter a title.";
  else if (p.title.trim().length > TITLE_MAX) e.title = `Keep the title under ${TITLE_MAX} characters.`;
  if (!isValidSlug(p.slug)) e.slug = "Use lowercase letters, numbers and single dashes, like summer-drills.";
  if (p.summary.trim().length > SUMMARY_MAX) e.summary = `Keep the summary under ${SUMMARY_MAX} characters.`;
  if (p.publishDate && !isValidDate(p.publishDate)) e.publishDate = "Choose a valid date.";
  if (JSON.stringify(p.body).length > BODY_MAX) e.body = "This post is too long. Try splitting it into two.";
  if (p.status === "published") {
    if (!p.summary.trim()) e.summary = "Add a short summary before publishing.";
    if (isEmptyDoc(p.body)) e.body = "Write something before publishing.";
    if (!p.publishDate) e.publishDate ??= "Choose a publish date.";
  }
  return e;
}

/** Reads a post sent to the server, trusting nothing. Null if it isn't a post. */
export function parsePost(value: unknown): BlogInput | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  if (!isPostId(v.id) || typeof v.title !== "string" || typeof v.slug !== "string") return null;
  if (v.status !== "draft" && v.status !== "published") return null;
  return {
    id: v.id,
    title: v.title.trim(),
    slug: v.slug.trim(),
    summary: typeof v.summary === "string" ? v.summary.trim() : "",
    coverPath: isImagePath(v.coverPath) ? v.coverPath : null,
    status: v.status,
    publishDate: typeof v.publishDate === "string" && v.publishDate ? v.publishDate : null,
    body: sanitizeDoc(v.body),
  };
}
