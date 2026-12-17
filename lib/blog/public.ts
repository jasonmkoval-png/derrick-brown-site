import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import { supabase } from "@/lib/supabase";
import { toLocalDate } from "@/lib/time";
import { livePosts, SUMMARY_COLUMNS, toPost, toSummary, type BlogPost, type BlogRow, type BlogSummary } from "./post";

/**
 * The blog as visitors see it. The connection here is anonymous, so the
 * database only ever hands over published posts (Row Level Security in
 * supabase/schema.sql): a draft can't leak even if this code had a bug.
 *
 * Results are cached for a few minutes, and refreshed right away when
 * Derrick saves or deletes a post (see app/api/blog/route.ts).
 */
export const BLOG_TAG = "blog";

/** The site's usual link-preview picture (app/opengraph-image.tsx), for pages without a cover photo. */
export const DEFAULT_PREVIEW = "/opengraph-image";

/** The blog table isn't there yet (supabase/add-blog.sql hasn't been run). */
const notSetUp = (e: PostgrestError) => e.code === "PGRST205" || e.code === "42P01";

async function readLive(): Promise<BlogSummary[]> {
  const today = toLocalDate(new Date());
  const { data, error } = await supabase()
    .from("blog_posts")
    .select(SUMMARY_COLUMNS)
    .eq("status", "published")
    .lte("publish_date", today)
    .order("publish_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) {
    if (notSetUp(error)) return [];
    throw new Error(`Blog: ${error.message}`);
  }
  return livePosts((data as BlogRow[]).map(toSummary), today);
}

/** Published posts, newest first. */
export async function getLivePosts(): Promise<BlogSummary[]> {
  "use cache";
  cacheTag(BLOG_TAG);
  cacheLife("minutes");
  return readLive();
}

/** One published post, or null if there isn't one at this address. */
export async function getLivePost(slug: string): Promise<BlogPost | null> {
  "use cache";
  cacheTag(BLOG_TAG);
  cacheLife("minutes");
  const { data, error } = await supabase().from("blog_posts").select("*").eq("slug", slug).eq("status", "published").maybeSingle();
  if (error) {
    if (notSetUp(error)) return null;
    throw new Error(`Blog: ${error.message}`);
  }
  if (!data) return null;
  return livePosts([toPost(data as BlogRow)], toLocalDate(new Date()))[0] ?? null;
}

/**
 * Should the menu show "Blog"? Used on every page, so a database problem
 * only hides the link and never breaks the page.
 */
export async function hasLivePosts(): Promise<boolean> {
  "use cache";
  cacheTag(BLOG_TAG);
  try {
    const any = (await readLive()).length > 0;
    cacheLife("hours");
    return any;
  } catch (err) {
    cacheLife("minutes"); // try again soon
    console.error("[blog] could not check for posts; hiding the menu link", err);
    return false;
  }
}
