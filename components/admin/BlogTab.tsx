"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { postDate } from "@/components/blog/Article";
import { Button } from "@/components/ui/Button";
import { Alert, Spinner } from "@/components/ui/form";
import { clearBackup, readBackup, type Backup } from "@/lib/blog/backup";
import { blogImageUrl, emptyDoc } from "@/lib/blog/content";
import { postState, type BlogInput, type BlogSummary } from "@/lib/blog/post";
import { deleteBlogPost, getBlogPost, getBlogPosts } from "@/lib/data/blog";
import { useAsync, useDataVersion } from "@/lib/hooks";
import { newId } from "@/lib/id";
import { toLocalDate } from "@/lib/time";
import { Empty, LinkButton, Panel, SaveMessage, useSaver } from "./ui";

const Loading = () => (
  <div role="status" className="flex items-center gap-3 text-fg-muted">
    <Spinner /> Loading…
  </div>
);

// The editor is only downloaded when a post is opened.
const BlogEditor = dynamic(() => import("./BlogEditor").then((m) => m.BlogEditor), { ssr: false, loading: Loading });

const newPost = (): BlogInput => ({
  id: newId("post"),
  title: "",
  slug: "",
  summary: "",
  coverPath: null,
  status: "draft",
  publishDate: null,
  body: emptyDoc(),
});

/** `saved` is the version in the database, or null for a brand new post. */
type Open = { draft: BlogInput; saved: BlogInput | null; unsaved: boolean };

/** Write, publish and delete blog posts. */
export function BlogTab() {
  const [open, setOpen] = useState<Open | null>(null);
  if (open) {
    return (
      <BlogEditor
        key={open.draft.id}
        initial={open.draft}
        saved={open.saved}
        unsaved={open.unsaved}
        onClose={() => setOpen(null)}
      />
    );
  }
  return <PostList onOpen={setOpen} />;
}

function PostList({ onOpen }: { onOpen: (o: Open) => void }) {
  const version = useDataVersion();
  const rows = useAsync(() => getBlogPosts(), [version]);
  const saver = useSaver();
  const [backup, setBackup] = useState<Backup | null>(readBackup);

  if (rows.error) {
    return (
      <Alert title="Couldn't load posts">
        If this is the first time, the blog_posts table may not exist yet: run supabase/add-blog.sql in the Supabase SQL
        Editor. ({String(rows.error)})
      </Alert>
    );
  }
  if (!rows.data) return <Loading />;

  const forget = () => {
    clearBackup();
    setBackup(null);
  };
  /** Only one unsaved post is kept, so check before starting on another. */
  const okToLeaveBackup = () => {
    if (!backup) return true;
    if (!window.confirm(`You have unsaved work on “${backup.draft.title || "Untitled"}”. Discard it?`)) return false;
    forget();
    return true;
  };
  const edit = (id: string) =>
    saver.run(async () => {
      const post = await getBlogPost(id);
      onOpen({ draft: post, saved: post, unsaved: false });
    });
  const resume = (b: Backup) =>
    saver.run(async () => {
      const exists = rows.data?.some((p) => p.id === b.draft.id);
      onOpen({ draft: b.draft, saved: exists ? await getBlogPost(b.draft.id) : null, unsaved: true });
    });

  return (
    <Panel
      title="Blog"
      description="Write posts for the blog page. Drafts are only visible here. The Blog link appears in the menu once a post is published."
      actions={
        <Button size="sm" onClick={() => okToLeaveBackup() && onOpen({ draft: newPost(), saved: null, unsaved: false })}>
          New post
        </Button>
      }
    >
      {backup && (
        <div className="mb-6">
          <Alert tone="info" title={`Unsaved work: ${backup.draft.title || "Untitled"}`}>
            <p>This device kept changes that weren&rsquo;t saved.</p>
            <div className="mt-4 flex flex-wrap gap-5">
              <LinkButton onClick={() => resume(backup)}>Keep writing</LinkButton>
              <LinkButton
                tone="danger"
                onClick={() => window.confirm("Discard these unsaved changes? This can't be undone.") && forget()}
              >
                Discard
              </LinkButton>
            </div>
          </Alert>
        </div>
      )}
      <SaveMessage message={saver.message} />
      {rows.data.length === 0 ? (
        <Empty>No posts yet. Tap “New post” to write the first one.</Empty>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {rows.data.map((p) => (
            <PostRow
              key={p.id}
              post={p}
              busy={saver.busy}
              onEdit={() => {
                if (backup?.draft.id === p.id) void resume(backup);
                else if (okToLeaveBackup()) void edit(p.id);
              }}
              onDelete={() => {
                if (!window.confirm(`Delete “${p.title}” and its photos? This can't be undone.`)) return;
                void saver
                  .run(() => deleteBlogPost(p.id), "Post deleted.")
                  .then((ok) => ok && backup?.draft.id === p.id && forget());
              }}
            />
          ))}
        </ul>
      )}
    </Panel>
  );
}

const STATES = {
  live: { label: "Published", style: "bg-success/15 text-success" },
  scheduled: { label: "Scheduled", style: "bg-primary text-on-primary" },
  draft: { label: "Draft", style: "bg-surface-raised text-fg-subtle" },
};

function PostRow({
  post: p,
  busy,
  onEdit,
  onDelete,
}: {
  post: BlogSummary;
  busy: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const state = postState(p, toLocalDate(new Date()));
  return (
    <li className="flex flex-wrap items-center gap-4 py-4 text-sm">
      {p.coverPath && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={blogImageUrl(p.coverPath)} alt="" loading="lazy" className="h-14 w-20 border border-line object-cover" />
      )}
      <div className="min-w-0 flex-1 basis-48">
        <p className="font-semibold [overflow-wrap:anywhere]">{p.title}</p>
        <p className="mt-2 flex flex-wrap items-center gap-3 text-xs text-fg-subtle">
          <span className={`px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.16em] ${STATES[state].style}`}>
            {STATES[state].label}
          </span>
          {p.publishDate ? postDate(p.publishDate) : "No date yet"}
        </p>
      </div>
      <div className={`flex gap-5 ${busy ? "pointer-events-none opacity-50" : ""}`}>
        {state === "live" && (
          <a
            href={`/blog/${p.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold uppercase tracking-[0.14em] text-fg-muted underline decoration-line-strong underline-offset-4 hover:text-primary"
          >
            View<span className="sr-only"> {p.title} (opens in a new tab)</span>
          </a>
        )}
        <LinkButton label={`Edit ${p.title}`} onClick={onEdit}>
          Edit
        </LinkButton>
        <LinkButton tone="danger" label={`Delete ${p.title}`} onClick={onDelete}>
          Delete
        </LinkButton>
      </div>
    </li>
  );
}
