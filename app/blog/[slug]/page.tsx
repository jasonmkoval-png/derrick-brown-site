import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Article } from "@/components/blog/Article";
import { ButtonLink } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/form";
import { blogImageUrl } from "@/lib/blog/content";
import { DEFAULT_PREVIEW, getLivePost } from "@/lib/blog/public";
import { isValidSlug } from "@/lib/blog/slug";
import { BOOK_HREF } from "@/lib/site";

// The shared header needs the page's address, which isn't known until someone
// visits. So the first visit to a post is built on the server, then cached.
export const instant = false;

type Props = PageProps<"/blog/[slug]">;

/** The published post at this address, or null (drafts count as not found). */
async function findPost(params: Props["params"]) {
  const { slug } = await params;
  return isValidSlug(slug) ? getLivePost(slug) : null;
}

/** Search results and link previews (texts, social media). */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await findPost(params);
  if (!post) return { title: "Post not found", robots: { index: false } };
  const url = `/blog/${post.slug}`;
  // Without a cover, the site's usual preview image is used.
  const images = [post.coverPath ? blogImageUrl(post.coverPath) : DEFAULT_PREVIEW];
  return {
    title: post.title,
    description: post.summary,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      url,
      title: post.title,
      description: post.summary,
      publishedTime: post.publishDate ?? undefined,
      images,
    },
    twitter: { card: "summary_large_image", title: post.title, description: post.summary, images },
  };
}

export default function BlogPostPage({ params }: Props) {
  return (
    <div className="container-site pb-24 pt-28 sm:pt-32">
      <div className="mx-auto mb-8 max-w-3xl">
        <Link
          href="/blog"
          className="flex w-fit items-center gap-2 text-sm font-medium text-fg-muted transition-colors duration-150 hover:text-fg"
        >
          <span aria-hidden="true">←</span> All posts
        </Link>
      </div>
      <Suspense
        fallback={
          <div role="status" className="mx-auto flex max-w-3xl items-center gap-3 text-fg-muted">
            <Spinner /> Loading…
          </div>
        }
      >
        <Post params={params} />
      </Suspense>
    </div>
  );
}

async function Post({ params }: Pick<Props, "params">) {
  const post = await findPost(params);
  if (!post) notFound();
  return (
    <>
      <Article post={post} />
      <div className="mt-16 flex flex-col items-center gap-3 border-t border-line pt-12 text-center">
        <p className="text-lg text-fg-muted">Ready to train?</p>
        <ButtonLink href={BOOK_HREF} size="lg" arrow>
          Book a session
        </ButtonLink>
      </div>
    </>
  );
}
