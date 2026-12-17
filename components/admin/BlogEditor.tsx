"use client";

import { useRef, useState, type FormEvent } from "react";
import { Article } from "@/components/blog/Article";
import { Button } from "@/components/ui/Button";
import { Alert, Field, Spinner, TextArea, TextInput } from "@/components/ui/form";
import { clearBackup, writeBackup } from "@/lib/blog/backup";
import { blogImageUrl } from "@/lib/blog/content";
import { postState, SUMMARY_MAX, TITLE_MAX, validatePost, type BlogErrors, type BlogInput, type BlogStatus } from "@/lib/blog/post";
import { slugify } from "@/lib/blog/slug";
import { saveBlogPost, uploadBlogImage } from "@/lib/data/blog";
import { formatDateString, toLocalDate } from "@/lib/time";
import { BlogBodyEditor } from "./BlogBodyEditor";
import { LinkButton, Panel, SaveMessage, useSaver } from "./ui";

/** Write or change one post. */
export function BlogEditor({
  initial,
  saved: initialSaved,
  unsaved,
  onClose,
}: {
  /** What to start from. */
  initial: BlogInput;
  /** The version in the database, or null for a new post. */
  saved: BlogInput | null;
  /** True when `initial` is unsaved work kept on this device. */
  unsaved: boolean;
  onClose: () => void;
}) {
  const [post, setPost] = useState(initial);
  const latest = useRef(initial); // photo uploads finish later, so they need the newest version
  const [saved, setSaved] = useState(initialSaved);
  const [dirty, setDirty] = useState(unsaved);
  const [errors, setErrors] = useState<BlogErrors>({});
  const [preview, setPreview] = useState(false);
  const [coverBusy, setCoverBusy] = useState(false);
  // The web address follows the title until it's edited by hand or published.
  const [ownSlug, setOwnSlug] = useState(
    initialSaved?.status === "published" || initial.slug !== slugify(initial.title),
  );
  const saver = useSaver();
  const uploads = useSaver();
  const coverRef = useRef<HTMLInputElement>(null);

  const today = toLocalDate(new Date());
  const state = saved ? postState(saved, today) : "draft";
  const isPublished = saved?.status === "published";
  const problems = Object.values(errors).filter(Boolean);

  const change = (fields: Partial<BlogInput>) => {
    const next = { ...latest.current, ...fields };
    latest.current = next;
    setPost(next);
    setDirty(true);
    writeBackup(next);
    // A message goes away once its field is being fixed.
    setErrors((old) => ({ ...old, ...Object.fromEntries(Object.keys(fields).map((k) => [k, undefined])) }));
    saver.clear();
  };

  const save = async (status: BlogStatus) => {
    const before = latest.current;
    // Publishing without a date means today.
    const next: BlogInput = {
      ...before,
      status,
      publishDate: before.publishDate || (status === "published" ? today : null),
    };
    const errs = validatePost(next);
    setErrors(errs);
    if (Object.keys(errs).length) {
      setPreview(false);
      return;
    }
    const message =
      status === "draft"
        ? isPublished
          ? "Taken off the site and saved as a draft."
          : "Draft saved."
        : postState(next, today) === "scheduled"
          ? `Scheduled. It will appear on ${formatDateString(next.publishDate!)}.`
          : "Saved. It's live on the site.";
    if (!(await saver.run(() => saveBlogPost(next), message))) return;
    setSaved(next);
    if (status === "published") setOwnSlug(true);
    if (latest.current === before) {
      latest.current = next;
      setPost(next);
      setDirty(false);
      clearBackup();
    } else {
      // More was typed while saving: keep it, with the date and status just saved.
      change({ status, publishDate: latest.current.publishDate || next.publishDate });
    }
  };

  const upload = async (file: File): Promise<string | null> => {
    let path: string | null = null;
    await uploads.run(async () => {
      path = await uploadBlogImage(initial.id, file);
    });
    return path;
  };

  const close = () => {
    if (dirty) {
      if (!window.confirm("Leave without saving? Your unsaved changes will be lost.")) return;
      clearBackup();
    }
    onClose();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void save(saved?.status ?? "draft"); // Enter key: save without changing the status
  };

  return (
    <Panel
      title={saved ? "Edit post" : "New post"}
      description={
        state === "live"
          ? "This post is live on the site."
          : state === "scheduled"
            ? `Scheduled for ${formatDateString(saved!.publishDate!)}. Not visible yet.`
            : "Draft: only you can see this."
      }
      actions={<LinkButton onClick={close}>← All posts</LinkButton>}
    >
      {preview && (
        <div>
          <p className="mb-8 border border-dashed border-line-strong p-4 text-sm text-fg-muted">
            Preview: this is how the post will look on the site.
          </p>
          <Article post={{ ...post, title: post.title || "Untitled", publishDate: post.publishDate || today }} />
        </div>
      )}

      {/* Hidden rather than removed during a preview, so "Undo" still works after. */}
      <form onSubmit={submit} noValidate hidden={preview}>
        <div className="space-y-6">
          <Field id="blog-title" label="Title" error={errors.title}>
            {(a) => (
              <TextInput
                {...a}
                maxLength={TITLE_MAX}
                value={post.title}
                invalid={!!errors.title}
                onChange={(e) =>
                  change({ title: e.target.value, ...(ownSlug ? {} : { slug: slugify(e.target.value) }) })
                }
              />
            )}
          </Field>

          <Field
            id="blog-summary"
            label="Short summary"
            error={errors.summary}
            hint="One or two sentences, shown on the blog page and when someone shares the link."
          >
            {(a) => (
              <TextArea
                {...a}
                rows={2}
                maxLength={SUMMARY_MAX}
                value={post.summary}
                invalid={!!errors.summary}
                onChange={(e) => change({ summary: e.target.value })}
              />
            )}
          </Field>

          <div>
            <p className="mb-2 flex items-baseline justify-between gap-3 text-sm font-medium">
              Cover photo <span className="text-xs font-normal text-fg-subtle">Optional</span>
            </p>
            {post.coverPath && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={blogImageUrl(post.coverPath)}
                alt="Current cover"
                className="mb-3 aspect-video w-full max-w-sm border border-line object-cover"
              />
            )}
            <div className="flex flex-wrap items-center gap-5">
              <Button size="sm" variant="secondary" disabled={coverBusy} onClick={() => coverRef.current?.click()}>
                {coverBusy && <Spinner />} {post.coverPath ? "Change photo" : "Choose photo"}
              </Button>
              {post.coverPath && (
                <LinkButton tone="danger" label="Remove cover photo" onClick={() => change({ coverPath: null })}>
                  Remove
                </LinkButton>
              )}
            </div>
            <input
              ref={coverRef}
              type="file"
              accept="image/*"
              aria-label="Cover photo"
              hidden
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                setCoverBusy(true);
                const coverPath = await upload(file);
                setCoverBusy(false);
                if (coverPath) change({ coverPath });
              }}
            />
          </div>

          <div>
            <p id="blog-body-label" className="mb-2 text-sm font-medium">
              Post
            </p>
            <BlogBodyEditor id="blog-body" initial={initial.body} onChange={(body) => change({ body })} onUpload={upload} />
            {errors.body && <p className="mt-2 text-sm text-danger">{errors.body}</p>}
            <SaveMessage message={uploads.message} />
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <Field
              id="blog-date"
              label="Publish date"
              error={errors.publishDate}
              hint="Leave empty for today. With a future date, the post stays hidden until then."
            >
              {(a) => (
                <TextInput
                  {...a}
                  type="date"
                  value={post.publishDate ?? ""}
                  invalid={!!errors.publishDate}
                  onChange={(e) => change({ publishDate: e.target.value || null })}
                />
              )}
            </Field>
            <Field id="blog-slug" label="Web address" error={errors.slug} hint={`/blog/${post.slug || "your-title"}`}>
              {(a) => (
                <TextInput
                  {...a}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={post.slug}
                  invalid={!!errors.slug}
                  onChange={(e) => {
                    setOwnSlug(true);
                    change({ slug: e.target.value.toLowerCase().replace(/\s/g, "-") });
                  }}
                />
              )}
            </Field>
          </div>
          {isPublished && post.slug !== saved.slug && (
            <Alert tone="info" title="Links you've already shared will stop working">
              This post was published at /blog/{saved.slug}. Change it back if people already have that link.
            </Alert>
          )}
        </div>
      </form>

      <div className="mt-8 space-y-4 border-t border-line pt-6">
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={saver.busy || uploads.busy} onClick={() => save("published")}>
            {saver.busy ? "Saving…" : isPublished ? "Save changes" : "Publish"}
          </Button>
          <Button variant="secondary" disabled={saver.busy || uploads.busy} onClick={() => save("draft")}>
            {isPublished ? "Unpublish" : "Save draft"}
          </Button>
          <Button variant="secondary" onClick={() => setPreview(!preview)}>
            {preview ? "Back to editing" : "Preview"}
          </Button>
        </div>
        {problems.length > 0 && (
          <p role="alert" className="text-sm text-danger">
            Not saved yet. {problems.join(" ")}
          </p>
        )}
        <SaveMessage message={saver.message} />
        {state === "live" && !dirty && (
          <a
            href={`/blog/${saved!.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block text-sm text-fg underline decoration-line-strong underline-offset-4 hover:decoration-fg"
          >
            View it on the site<span className="sr-only"> (opens in a new tab)</span> ↗
          </a>
        )}
      </div>
    </Panel>
  );
}
