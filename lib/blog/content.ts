/**
 * What a blog post may contain, and the code that enforces it.
 *
 * Posts are saved as structured data (the editor's JSON), never as HTML.
 * sanitizeDoc() rebuilds a post from scratch using only the pieces listed
 * here, so anything else (scripts, unknown blocks, unsafe links) is left
 * out. It runs when a post is saved and again before it is shown.
 */

export type Mark = { type: "bold" } | { type: "italic" } | { type: "link"; attrs: { href: string } };
export type Inline = { type: "text"; text: string; marks?: Mark[] } | { type: "hardBreak" };
export type ListItem = { type: "listItem"; content: Block[] };
export type Block =
  | { type: "paragraph"; content?: Inline[] }
  | { type: "heading"; attrs: { level: 2 | 3 }; content?: Inline[] }
  | { type: "bulletList"; content: ListItem[] }
  | { type: "orderedList"; content: ListItem[] }
  | { type: "blogImage"; attrs: { path: string; alt: string } }
  | { type: "youtube"; attrs: { videoId: string } };
export type BlogDoc = { type: "doc"; content: Block[] };

export const ALT_MAX = 200;
const MAX_DEPTH = 6; // lists inside lists

export const emptyDoc = (): BlogDoc => ({ type: "doc", content: [{ type: "paragraph" }] });

// ---------------------------------------------------------- safe addresses

/** A link that is safe to click, or null. Blocks javascript:, data: and the like. */
export function safeHref(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const href = value.trim();
  // A page on this site, like /book. ("//x.com" and "/\x.com" go elsewhere.)
  if (/^\/(?![/\\])/.test(href)) return /[\u0000-\u001f]/.test(href) ? null : href;
  try {
    const url = new URL(href);
    return ["http:", "https:", "mailto:", "tel:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

/** Turns what someone types ("example.com") into a safe link, or null. */
export function linkFromInput(input: string): string | null {
  const text = input.trim();
  if (!text) return null;
  if (/^[^\s@/:]+@[^\s@/]+\.[^\s@/]+$/.test(text)) return safeHref(`mailto:${text}`);
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#:]\S*)?$/i.test(text)) return safeHref(`https://${text}`);
  return safeHref(text);
}

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

/** The 11-character video id from any usual YouTube link, or null. */
export function youtubeId(link: string): string | null {
  const text = link.trim();
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www|m|music)\./, "");
  const parts = url.pathname.split("/").filter(Boolean);
  let id: string | null | undefined;
  if (host === "youtu.be") id = parts[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    id = ["shorts", "embed", "live"].includes(parts[0]) ? parts[1] : parts[0] === "watch" ? url.searchParams.get("v") : null;
  }
  return id && VIDEO_ID.test(id) ? id : null;
}

// ------------------------------------------------------------------ photos

export const BLOG_BUCKET = "blog-images";

/** Post ids are also used as photo folder names. */
export const isPostId = (id: unknown): id is string => typeof id === "string" && /^[A-Za-z0-9_-]{8,80}$/.test(id);

/** Only files in our own storage: "<post id>/<file name>". */
export function isImagePath(path: unknown): path is string {
  return typeof path === "string" && /^[A-Za-z0-9_-]{8,80}\/[A-Za-z0-9_-]{1,80}\.(jpg|png|webp)$/.test(path);
}

export function blogImageUrl(path: string): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BLOG_BUCKET}/${path}`;
}

// --------------------------------------------------------------- sanitizing

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const children = (node: Raw): Raw[] => (Array.isArray(node.content) ? node.content.filter(isObject) : []);
const attrs = (node: Raw): Raw => (isObject(node.attrs) ? node.attrs : {});

function cleanMarks(value: unknown): Mark[] {
  if (!Array.isArray(value)) return [];
  const marks: Mark[] = [];
  for (const m of value.filter(isObject)) {
    if (marks.some((seen) => seen.type === m.type)) continue;
    if (m.type === "bold" || m.type === "italic") marks.push({ type: m.type });
    if (m.type === "link") {
      const href = safeHref(attrs(m).href);
      if (href) marks.push({ type: "link", attrs: { href } });
    }
  }
  return marks;
}

function cleanInline(node: Raw): Inline[] {
  return children(node).flatMap((n): Inline[] => {
    if (n.type === "hardBreak") return [{ type: "hardBreak" }];
    if (n.type !== "text" || typeof n.text !== "string" || !n.text) return [];
    const marks = cleanMarks(n.marks);
    return [marks.length ? { type: "text", text: n.text, marks } : { type: "text", text: n.text }];
  });
}

function cleanBlocks(nodes: Raw[], depth: number): Block[] {
  if (depth > MAX_DEPTH) return [];
  return nodes.flatMap((n): Block[] => {
    switch (n.type) {
      case "paragraph": {
        const content = cleanInline(n);
        return [content.length ? { type: "paragraph", content } : { type: "paragraph" }];
      }
      case "heading": {
        const content = cleanInline(n);
        const level = attrs(n).level === 3 ? 3 : 2;
        return content.length ? [{ type: "heading", attrs: { level }, content }] : [];
      }
      case "bulletList":
      case "orderedList": {
        const items = children(n)
          .filter((item) => item.type === "listItem")
          .map((item): ListItem => {
            const content = cleanBlocks(children(item), depth + 1);
            // The editor needs every list item to start with a paragraph.
            if (content[0]?.type !== "paragraph") content.unshift({ type: "paragraph" });
            return { type: "listItem", content };
          });
        return items.length ? [{ type: n.type, content: items }] : [];
      }
      case "blogImage": {
        const { path, alt } = attrs(n);
        if (!isImagePath(path)) return [];
        return [{ type: "blogImage", attrs: { path, alt: typeof alt === "string" ? alt.trim().slice(0, ALT_MAX) : "" } }];
      }
      case "youtube": {
        const { videoId } = attrs(n);
        return typeof videoId === "string" && VIDEO_ID.test(videoId) ? [{ type: "youtube", attrs: { videoId } }] : [];
      }
      default:
        return [];
    }
  });
}

/** A clean copy of a post body, holding only what's allowed. Never throws. */
export function sanitizeDoc(value: unknown): BlogDoc {
  const content = isObject(value) && value.type === "doc" ? cleanBlocks(children(value), 0) : [];
  return content.length ? { type: "doc", content } : emptyDoc();
}

/** True when there is nothing to read or look at. */
export function isEmptyDoc(doc: BlogDoc): boolean {
  const empty = (b: Block): boolean => {
    if (b.type === "blogImage" || b.type === "youtube") return false;
    if (b.type === "bulletList" || b.type === "orderedList") return b.content.every((i) => i.content.every(empty));
    return !b.content?.some((n) => n.type === "text" && n.text.trim());
  };
  return doc.content.every(empty);
}
