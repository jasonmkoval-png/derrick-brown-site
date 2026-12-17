/**
 * Blog data for the admin Blog tab. Reading goes straight to Supabase, where
 * Row Level Security lets only Derrick see drafts. Saving and deleting go
 * through app/api/blog, which checks and cleans the post and refreshes the
 * public pages.
 */
import { BLOG_BUCKET } from "@/lib/blog/content";
import { shrinkImage } from "@/lib/blog/image";
import { SUMMARY_COLUMNS, toPost, toSummary, type BlogInput, type BlogPost, type BlogRow, type BlogSummary } from "@/lib/blog/post";
import { CHANGE_EVENT, DataError } from "@/lib/data";
import { newId } from "@/lib/id";
import { supabase } from "@/lib/supabase";

/** Every post, drafts included, last edited first. */
export async function getBlogPosts(): Promise<BlogSummary[]> {
  const { data, error } = await supabase().from("blog_posts").select(SUMMARY_COLUMNS).order("updated_at", { ascending: false });
  if (error) throw new Error(`Database error: ${error.message}`);
  return (data as BlogRow[]).map(toSummary);
}

export async function getBlogPost(id: string): Promise<BlogPost> {
  const { data, error } = await supabase().from("blog_posts").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Database error: ${error.message}`);
  if (!data) throw new DataError("NOT_FOUND", "That post no longer exists.");
  return toPost(data as BlogRow);
}

async function send(method: "POST" | "DELETE", body: unknown): Promise<void> {
  const { data } = await supabase().auth.getSession();
  let res: Response;
  try {
    res = await fetch("/api/blog", {
      method,
      headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token ?? ""}` },
      body: JSON.stringify(body),
    });
  } catch {
    throw new DataError("VALIDATION", "Couldn't reach the site. Check your connection and try again.");
  }
  const result = (await res.json().catch(() => null)) as { ok: boolean; message?: string } | null;
  if (!res.ok || !result?.ok) {
    throw new DataError(res.status === 401 ? "NOT_ALLOWED" : "VALIDATION", result?.message ?? "Something went wrong. Please try again.");
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export const saveBlogPost = (post: BlogInput) => send("POST", post);
export const deleteBlogPost = (id: string) => send("DELETE", { id });

/** Shrinks and uploads a photo. Returns its path in the blog-images bucket. */
export async function uploadBlogImage(postId: string, file: File): Promise<string> {
  let blob: Blob;
  try {
    blob = await shrinkImage(file);
  } catch {
    throw new DataError("VALIDATION", "That file couldn't be opened as a photo. Try a JPG or PNG.");
  }
  const path = `${postId}/${newId()}.jpg`;
  const { error } = await supabase()
    .storage.from(BLOG_BUCKET)
    .upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) throw new DataError("NOT_ALLOWED", "The photo couldn't be uploaded. Check your connection and that you're signed in.");
  return path;
}
