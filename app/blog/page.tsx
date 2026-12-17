import type { Metadata } from "next";
import Link from "next/link";
import { postDate } from "@/components/blog/Article";
import { blogImageUrl } from "@/lib/blog/content";
import { DEFAULT_PREVIEW, getLivePosts } from "@/lib/blog/public";
import { SITE } from "@/lib/site";

const description = "Basketball training tips, drills and updates from Derrick Brown.";

export const metadata: Metadata = {
  title: "Blog",
  description,
  alternates: { canonical: "/blog" },
  openGraph: { url: "/blog", title: `Blog | ${SITE.name}`, description, images: [DEFAULT_PREVIEW] },
  twitter: { card: "summary_large_image", title: `Blog | ${SITE.name}`, description, images: [DEFAULT_PREVIEW] },
};

/** Published posts, newest first. Derrick writes them in /admin → Blog. */
export default async function BlogPage() {
  const posts = await getLivePosts();
  return (
    <div className="container-site pb-24 pt-28 sm:pt-32">
      <h1 className="display text-5xl sm:text-6xl">Blog</h1>
      {posts.length === 0 ? (
        <p className="mt-6 text-lg text-fg-muted">No posts yet. Check back soon.</p>
      ) : (
        <ul className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => (
            <li
              key={p.id}
              className="relative flex flex-col border border-line bg-surface transition-colors duration-300 focus-within:border-line-strong hover:border-line-strong"
            >
              {p.coverPath && (
                // Already shrunk on upload, so it doesn't need next/image.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={blogImageUrl(p.coverPath)}
                  alt=""
                  loading="lazy"
                  className="aspect-video w-full border-b border-line object-cover"
                />
              )}
              <div className="p-6 sm:p-8">
                <p className="text-sm text-fg-subtle">
                  <time dateTime={p.publishDate!}>{postDate(p.publishDate!)}</time>
                </p>
                <h2 className="display mt-3 text-3xl [overflow-wrap:anywhere]">
                  {/* The link covers the whole card. */}
                  <Link href={`/blog/${p.slug}`} className="after:absolute after:inset-0">
                    {p.title}
                  </Link>
                </h2>
                <p className="mt-4 leading-relaxed text-fg-muted [overflow-wrap:anywhere]">{p.summary}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
