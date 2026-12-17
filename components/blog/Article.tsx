import { blogImageUrl, sanitizeDoc, type Block, type BlogDoc, type Inline } from "@/lib/blog/content";
import type { BlogPost } from "@/lib/blog/post";
import { formatDateString } from "@/lib/time";

/** "December 17, 2026" (the site's long date without the weekday). */
export const postDate = (date: string) => formatDateString(date, "long").replace(/^\w+, /, "");

/** A blog post. Used by the public page and by the admin preview, so they always match. */
export function Article({ post }: { post: Pick<BlogPost, "title" | "summary" | "coverPath" | "publishDate" | "body"> }) {
  return (
    <article className="mx-auto max-w-3xl">
      {post.publishDate && (
        <p className="eyebrow">
          <time dateTime={post.publishDate}>{postDate(post.publishDate)}</time>
        </p>
      )}
      <h1 className="display mt-4 text-5xl [overflow-wrap:anywhere] sm:text-6xl">{post.title}</h1>
      {post.summary && <p className="mt-6 text-xl leading-relaxed text-fg-muted">{post.summary}</p>}
      {post.coverPath && (
        // Already shrunk on upload, so it doesn't need next/image.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={blogImageUrl(post.coverPath)} alt="" className="mt-10 h-auto w-full border border-line" />
      )}
      <PostBody doc={post.body} />
    </article>
  );
}

/**
 * Turns a post's saved data into page elements. There is no raw HTML here:
 * React shows all text as plain text, and only the pieces below exist.
 */
function PostBody({ doc }: { doc: BlogDoc }) {
  return <div className="post-body mt-10">{sanitizeDoc(doc).content.map((b, i) => <BlockView key={i} block={b} />)}</div>;
}

function BlockView({ block: b }: { block: Block }) {
  switch (b.type) {
    case "paragraph":
      return <p>{b.content ? <InlineView nodes={b.content} /> : <br />}</p>;
    case "heading": {
      const Tag = b.attrs.level === 3 ? "h3" : "h2";
      return (
        <Tag>
          <InlineView nodes={b.content ?? []} />
        </Tag>
      );
    }
    case "bulletList":
    case "orderedList": {
      const Tag = b.type === "bulletList" ? "ul" : "ol";
      return (
        <Tag>
          {b.content.map((item, i) => (
            <li key={i}>
              {item.content.map((c, j) => (
                <BlockView key={j} block={c} />
              ))}
            </li>
          ))}
        </Tag>
      );
    }
    case "blogImage":
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={blogImageUrl(b.attrs.path)} alt={b.attrs.alt} loading="lazy" />;
    case "youtube":
      return (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${b.attrs.videoId}`}
          title="YouTube video"
          loading="lazy"
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          className="aspect-video w-full border border-line"
        />
      );
  }
}

function InlineView({ nodes }: { nodes: Inline[] }) {
  return nodes.map((n, i) => {
    if (n.type === "hardBreak") return <br key={i} />;
    let out: React.ReactNode = n.text;
    for (const m of n.marks ?? []) {
      if (m.type === "bold") out = <strong>{out}</strong>;
      else if (m.type === "italic") out = <em>{out}</em>;
      else {
        const outside = /^https?:/.test(m.attrs.href);
        out = (
          <a href={m.attrs.href} {...(outside && { target: "_blank", rel: "noopener noreferrer" })}>
            {out}
          </a>
        );
      }
    }
    return <span key={i}>{out}</span>;
  });
}
