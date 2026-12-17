"use client";

import { mergeAttributes, Node } from "@tiptap/core";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Spinner, TextInput } from "@/components/ui/form";
import { ALT_MAX, blogImageUrl, linkFromInput, safeHref, sanitizeDoc, youtubeId, type BlogDoc } from "@/lib/blog/content";
import { LinkButton } from "./ui";

/** A photo from our own storage. Photos pasted from other sites are ignored. */
const BlogImage = Node.create({
  name: "blogImage",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => ({
    path: { default: "", parseHTML: (el: HTMLElement) => el.getAttribute("data-path"), renderHTML: () => ({}) },
    alt: { default: "" },
  }),
  parseHTML: () => [{ tag: "img[data-path]" }],
  renderHTML: ({ node, HTMLAttributes }) => [
    "img",
    mergeAttributes(HTMLAttributes, { "data-path": node.attrs.path, src: blogImageUrl(node.attrs.path) }),
  ],
});

/** A YouTube video. The editor shows its picture; the post and preview show the player. */
const YouTube = Node.create({
  name: "youtube",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => ({
    videoId: { default: "", parseHTML: (el: HTMLElement) => el.getAttribute("data-youtube"), renderHTML: () => ({}) },
  }),
  parseHTML: () => [{ tag: "div[data-youtube]" }],
  renderHTML: ({ node }) => [
    "div",
    { "data-youtube": node.attrs.videoId, class: "border border-line-strong" },
    ["img", { src: `https://i.ytimg.com/vi/${node.attrs.videoId}/hqdefault.jpg`, alt: "", class: "aspect-video w-full object-cover" }],
    ["span", { class: "block p-3 text-sm" }, "▶ YouTube video (plays in the preview and on the site)"],
  ],
});

const EXTENSIONS = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    link: {
      openOnClick: false,
      defaultProtocol: "https",
      isAllowedUri: (url) => safeHref(url) !== null || linkFromInput(url) !== null,
    },
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    strike: false,
    underline: false,
  }),
  BlogImage,
  YouTube,
];

/** The writing area: what you see is how the post will look. */
export function BlogBodyEditor({
  id,
  initial,
  onChange,
  onUpload,
}: {
  id: string;
  initial: BlogDoc;
  onChange: (doc: BlogDoc) => void;
  /** Uploads a photo and returns its path, or null if it failed (the parent shows why). */
  onUpload: (file: File) => Promise<string | null>;
}) {
  const editor = useEditor({
    extensions: EXTENSIONS,
    content: initial,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        id,
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": `${id}-label`,
        class: "post-body min-h-72 p-4 focus:outline-none sm:p-6",
      },
      // Pasting just a YouTube link adds the video.
      handlePaste: (view, event) => {
        const videoId = youtubeId(event.clipboardData?.getData("text/plain") ?? "");
        if (!videoId) return false;
        view.dispatch(view.state.tr.replaceSelectionWith(view.state.schema.nodes.youtube.create({ videoId })).scrollIntoView());
        return true;
      },
    },
    onUpdate: ({ editor: e }) => onChange(sanitizeDoc(e.getJSON())),
  });
  if (!editor) return null;
  return (
    <div className="border border-line-strong bg-canvas focus-within:border-primary">
      <Toolbar editor={editor} onUpload={onUpload} />
      <EditorContent editor={editor} />
    </div>
  );
}

type Asking = { kind: "link" | "video"; value: string; error?: string };

function Toolbar({ editor, onUpload }: { editor: Editor; onUpload: (file: File) => Promise<string | null> }) {
  const on = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      list: e.isActive("bulletList"),
      link: e.isActive("link"),
      href: (e.getAttributes("link").href as string | undefined) ?? "",
      photo: e.isActive("blogImage"),
      alt: (e.getAttributes("blogImage").alt as string | undefined) ?? "",
      video: e.isActive("youtube"),
      canUndo: e.can().undo(),
    }),
  });
  const [asking, setAsking] = useState<Asking | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  /** Adds a photo or video after the cursor, with a line below to keep writing. */
  const insertBlock = (node: { type: string; attrs: Record<string, string> }) =>
    editor.chain().focus().insertContentAt(editor.state.selection.to, [node, { type: "paragraph" }]).run();

  const addPhoto = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    const path = await onUpload(file);
    setUploading(false);
    if (path && !editor.isDestroyed) insertBlock({ type: "blogImage", attrs: { path, alt: "" } });
  };

  const submitAsk = () => {
    if (!asking) return;
    if (asking.kind === "video") {
      const videoId = youtubeId(asking.value);
      if (!videoId) return setAsking({ ...asking, error: "That doesn't look like a YouTube video link." });
      insertBlock({ type: "youtube", attrs: { videoId } });
    } else {
      const href = linkFromInput(asking.value);
      if (!href) return setAsking({ ...asking, error: "That doesn't look like a web address. Try example.com." });
      const chain = editor.chain().focus();
      if (on.link) chain.extendMarkRange("link").setLink({ href }).run();
      else if (editor.state.selection.empty) {
        // Nothing selected: add the address itself as the link text.
        chain.insertContent({ type: "text", text: asking.value.trim(), marks: [{ type: "link", attrs: { href } }] }).run();
      } else chain.setLink({ href }).run();
    }
    setAsking(null);
  };

  return (
    // Stays under the site header while writing a long post.
    <div className="sticky top-16 z-10 border-b border-line-strong bg-surface">
      <div role="toolbar" aria-label="Formatting" className="flex flex-wrap gap-1 p-1">
        <Tool label="Heading" active={on.h2} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
          Heading
        </Tool>
        <Tool label="Small heading" active={on.h3} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>
          <span className="text-xs">Heading</span>
        </Tool>
        <Tool label="Bold" active={on.bold} onClick={() => editor.chain().focus().toggleBold().run()}>
          <strong>B</strong>
        </Tool>
        <Tool label="Italic" active={on.italic} onClick={() => editor.chain().focus().toggleItalic().run()}>
          <em className="font-serif">I</em>
        </Tool>
        <Tool label="Bullet list" active={on.list} onClick={() => editor.chain().focus().toggleBulletList().run()}>
          • List
        </Tool>
        <Tool label="Link" active={on.link} onClick={() => setAsking({ kind: "link", value: on.href })}>
          Link
        </Tool>
        <Tool label="Add photo" disabled={uploading} onClick={() => fileRef.current?.click()}>
          {uploading ? <Spinner /> : "Photo"}
        </Tool>
        <Tool label="Add YouTube video" onClick={() => setAsking({ kind: "video", value: "" })}>
          Video
        </Tool>
        <Tool label="Undo" disabled={!on.canUndo} onClick={() => editor.chain().focus().undo().run()}>
          Undo
        </Tool>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        aria-label="Add photo to the post"
        hidden
        onChange={(e) => {
          void addPhoto(e.target.files?.[0]);
          e.target.value = ""; // so the same photo can be picked again
        }}
      />

      {asking && (
        <div className="border-t border-line p-3">
          <label htmlFor="blog-ask" className="text-sm font-medium">
            {asking.kind === "link" ? "Web address to link to" : "Paste a YouTube link"}
          </label>
          <TextInput
            id="blog-ask"
            autoFocus
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            className="mt-2"
            invalid={!!asking.error}
            aria-describedby={asking.error ? "blog-ask-error" : undefined}
            value={asking.value}
            placeholder={asking.kind === "link" ? "example.com" : "https://youtu.be/…"}
            onChange={(e) => setAsking({ kind: asking.kind, value: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Escape") setAsking(null);
              if (e.key !== "Enter") return;
              e.preventDefault(); // don't submit the whole post
              submitAsk();
            }}
          />
          {asking.error && (
            <p id="blog-ask-error" role="alert" className="mt-2 text-sm text-danger">
              {asking.error}
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <Button size="sm" onClick={submitAsk}>
              Add
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setAsking(null)}>
              Cancel
            </Button>
            {asking.kind === "link" && on.link && (
              <LinkButton
                tone="danger"
                onClick={() => {
                  editor.chain().focus().extendMarkRange("link").unsetLink().run();
                  setAsking(null);
                }}
              >
                Remove link
              </LinkButton>
            )}
          </div>
        </div>
      )}

      {!asking && (on.photo || on.video) && (
        <div className="flex flex-wrap items-end gap-4 border-t border-line p-3">
          {on.photo && (
            <div className="min-w-0 flex-1 basis-56">
              <label htmlFor="blog-alt" className="text-sm font-medium">
                Describe this photo <span className="font-normal text-fg-subtle">(for people who can&rsquo;t see it)</span>
              </label>
              <TextInput
                id="blog-alt"
                className="mt-2"
                maxLength={ALT_MAX}
                value={on.alt}
                onChange={(e) => editor.commands.updateAttributes("blogImage", { alt: e.target.value })}
                onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
              />
            </div>
          )}
          <LinkButton tone="danger" onClick={() => editor.chain().focus().deleteSelection().run()}>
            {on.photo ? "Remove photo" : "Remove video"}
          </LinkButton>
        </div>
      )}
    </div>
  );
}

function Tool({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      // Keeps the text selected (and the phone keyboard open) when tapping a button.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`grid h-11 min-w-11 place-items-center px-2 text-sm sm:px-3 transition-colors duration-150 disabled:opacity-40 ${
        active ? "bg-primary text-on-primary" : "text-fg hover:bg-surface-raised"
      }`}
    >
      {children}
    </button>
  );
}
