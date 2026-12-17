/** The end of a post's web address: "5 Footwork Drills!" → "5-footwork-drills". */

export const SLUG_MAX = 80;

export function slugify(title: string): string {
  return title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // é → e
    .toLowerCase()
    .replace(/['’‘]/g, "") // don't → dont
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, SLUG_MAX)
    .replace(/^-+|-+$/g, "");
}

/** Must match the check on blog_posts.slug in supabase/schema.sql. */
export function isValidSlug(slug: string): boolean {
  return slug.length <= SLUG_MAX && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug);
}
