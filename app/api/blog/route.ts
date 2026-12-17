import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { revalidateTag } from "next/cache";
import { BLOG_BUCKET, isPostId } from "@/lib/blog/content";
import { parsePost, validatePost } from "@/lib/blog/post";
import { BLOG_TAG } from "@/lib/blog/public";

/**
 * Saving and deleting blog posts (the admin Blog tab).
 *
 * The browser sends Derrick's sign-in token. Every request is checked here
 * first, then made with that same token (never the secret key), so the
 * database's security rules check it a second time.
 */

const no = (status: number, message: string) => Response.json({ ok: false, message }, { status });
const NOT_ALLOWED = "You need to be signed in as Derrick to make this change.";

/** A connection acting as the signed-in admin, or null for anyone else. */
async function asAdmin(request: Request): Promise<SupabaseClient | null> {
  const token = /^Bearer (\S+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) return null;
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  // public.is_admin() in supabase/schema.sql: the one place that decides who the admin is.
  const { data, error } = await db.rpc("is_admin");
  return !error && data === true ? db : null;
}

/** Save a new or existing post. */
export async function POST(request: Request) {
  const db = await asAdmin(request);
  if (!db) return no(401, NOT_ALLOWED);

  // parsePost also strips anything not allowed in a post.
  const post = parsePost(await request.json().catch(() => null));
  if (!post) return no(400, "Some details are missing. Please check the post and try again.");
  const problem = Object.values(validatePost(post))[0];
  if (problem) return no(400, problem);

  const { data, error } = await db
    .from("blog_posts")
    .upsert({
      id: post.id,
      title: post.title,
      slug: post.slug,
      summary: post.summary,
      cover_path: post.coverPath,
      body: post.body,
      status: post.status,
      publish_date: post.publishDate,
      updated_at: new Date().toISOString(),
    })
    .select("id");
  if (error?.code === "23505") return no(409, "Another post already uses this web address. Please change it.");
  if (error || !data?.length) {
    console.error("[blog] could not save", error);
    return no(500, "Something went wrong saving the post. Please try again.");
  }

  revalidateTag(BLOG_TAG, { expire: 0 }); // show the change on the site right away
  return Response.json({ ok: true });
}

/** Delete a post and its photos. */
export async function DELETE(request: Request) {
  const db = await asAdmin(request);
  if (!db) return no(401, NOT_ALLOWED);

  const body = (await request.json().catch(() => null)) as { id?: unknown } | null;
  if (!isPostId(body?.id)) return no(400, "That post couldn't be found.");
  const id = body.id;

  const { data, error } = await db.from("blog_posts").delete().eq("id", id).select("id");
  if (error) {
    console.error("[blog] could not delete", error);
    return no(500, "Something went wrong deleting the post. Please try again.");
  }
  if (!data.length) return no(404, "That post was already deleted.");
  revalidateTag(BLOG_TAG, { expire: 0 });

  // The post is gone either way; leftover photos are only wasted space.
  const bucket = db.storage.from(BLOG_BUCKET);
  const files = await bucket.list(id, { limit: 1000 });
  const paths = files.data?.map((f) => `${id}/${f.name}`) ?? [];
  const removed = paths.length ? await bucket.remove(paths) : null;
  if (files.error || removed?.error) console.error("[blog] could not delete photos", files.error ?? removed?.error);

  return Response.json({ ok: true });
}
