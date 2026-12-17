import { describe, expect, it } from "vitest";
import { emptyDoc, isEmptyDoc, isImagePath, linkFromInput, safeHref, sanitizeDoc, youtubeId } from "./content";

const doc = (...content: unknown[]) => ({ type: "doc", content });
const p = (text: string, marks?: unknown[]) => ({ type: "paragraph", content: [{ type: "text", text, ...(marks && { marks }) }] });
const IMAGE = "post_12345678/abc-1.jpg";
const VIDEO = "dQw4w9WgXcQ";

describe("sanitizeDoc", () => {
  it("keeps everything the editor can make", () => {
    const post = doc(
      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Warm up" }] },
      p("Go", [{ type: "bold" }, { type: "italic" }, { type: "link", attrs: { href: "https://example.com/" } }]),
      { type: "bulletList", content: [{ type: "listItem", content: [p("Jab step")] }] },
      { type: "blogImage", attrs: { path: IMAGE, alt: "A drill" } },
      { type: "youtube", attrs: { videoId: VIDEO } },
    );
    expect(sanitizeDoc(post)).toEqual(post);
  });

  it("drops unknown blocks and extra attributes", () => {
    const dirty = doc(
      { type: "script", content: [{ type: "text", text: "alert(1)" }] },
      { type: "html", attrs: { html: "<img onerror=alert(1)>" } },
      { type: "paragraph", attrs: { onclick: "alert(1)" }, content: [{ type: "text", text: "Hi", onclick: "x" }] },
    );
    expect(sanitizeDoc(dirty)).toEqual(doc(p("Hi")));
  });

  it("removes unsafe links but keeps their text", () => {
    const dirty = doc(p("Click", [{ type: "link", attrs: { href: "javascript:alert(1)" } }, { type: "underline" }]));
    expect(sanitizeDoc(dirty)).toEqual(doc(p("Click")));
  });

  it("only allows our own photos and real video ids", () => {
    const dirty = doc(
      { type: "blogImage", attrs: { path: "https://evil.example/x.jpg" } },
      { type: "blogImage", attrs: { path: "../../secret/x.jpg" } },
      { type: "youtube", attrs: { videoId: 'x" onload="alert(1)' } },
      p("ok"),
    );
    expect(sanitizeDoc(dirty)).toEqual(doc(p("ok")));
  });

  it("survives anything that isn't a post", () => {
    for (const junk of [null, undefined, 5, "<script>", [], {}, { type: "doc" }, doc(null, 3, "x")]) {
      expect(sanitizeDoc(junk)).toEqual(emptyDoc());
    }
  });

  it("stops at very deep lists", () => {
    let list: unknown = p("deep");
    for (let i = 0; i < 5000; i++) list = { type: "bulletList", content: [{ type: "listItem", content: [list] }] };
    expect(JSON.stringify(sanitizeDoc(doc(list)))).not.toContain("deep");
  });
});

describe("safeHref", () => {
  it("allows web, email, phone and same-site links", () => {
    expect(safeHref("https://example.com/a?b=1")).toBe("https://example.com/a?b=1");
    expect(safeHref("mailto:a@b.com")).toBe("mailto:a@b.com");
    expect(safeHref("tel:+12085551234")).toBe("tel:+12085551234");
    expect(safeHref("/book")).toBe("/book");
  });
  it("blocks everything else, including disguised scripts", () => {
    const bad = [
      "javascript:alert(1)",
      "JaVaScRiPt:alert(1)",
      " java\nscript:alert(1)",
      "\u0001javascript:alert(1)",
      "data:text/html,<script>1</script>",
      "vbscript:x",
      "//evil.example",
      "/\\evil.example",
      "/\t/evil.example",
      "",
      null,
      5,
    ];
    for (const href of bad) expect(safeHref(href)).toBeNull();
  });
});

describe("linkFromInput", () => {
  it("completes what people usually type", () => {
    expect(linkFromInput("example.com")).toBe("https://example.com/");
    expect(linkFromInput("www.example.com/page")).toBe("https://www.example.com/page");
    expect(linkFromInput("coach@example.com")).toBe("mailto:coach@example.com");
    expect(linkFromInput("just words")).toBeNull();
    expect(linkFromInput("javascript:alert(1)")).toBeNull();
  });
});

describe("youtubeId", () => {
  it("reads the usual kinds of YouTube link", () => {
    const links = [
      `https://www.youtube.com/watch?v=${VIDEO}&t=10s`,
      `https://youtu.be/${VIDEO}?si=abc`,
      `youtube.com/shorts/${VIDEO}`,
      `https://m.youtube.com/watch?app=desktop&v=${VIDEO}`,
      `https://www.youtube.com/live/${VIDEO}`,
    ];
    for (const link of links) expect(youtubeId(link)).toBe(VIDEO);
  });
  it("refuses other sites and links without a video", () => {
    const links = ["", "hello", "https://vimeo.com/1", `https://youtube.com.evil.example/watch?v=${VIDEO}`, "https://youtube.com/@coach"];
    for (const link of links) expect(youtubeId(link)).toBeNull();
  });
});

describe("small checks", () => {
  it("recognises photo paths", () => {
    expect(isImagePath(IMAGE)).toBe(true);
    for (const bad of ["x.jpg", "post_12345678/a.svg", "post_12345678/../a.jpg", "/post_12345678/a.jpg"]) {
      expect(isImagePath(bad)).toBe(false);
    }
  });
  it("knows an empty post", () => {
    expect(isEmptyDoc(emptyDoc())).toBe(true);
    expect(isEmptyDoc(sanitizeDoc(doc(p("   "))))).toBe(true);
    expect(isEmptyDoc(sanitizeDoc(doc(p("Hi"))))).toBe(false);
    expect(isEmptyDoc(sanitizeDoc(doc({ type: "youtube", attrs: { videoId: VIDEO } })))).toBe(false);
  });
});
