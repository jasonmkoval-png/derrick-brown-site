import { describe, expect, it } from "vitest";
import { emptyDoc, sanitizeDoc } from "./content";
import { fitWithin } from "./image";
import { livePosts, parsePost, postState, validatePost, type BlogInput } from "./post";

const TODAY = "2026-12-17";
const body = sanitizeDoc({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Hello" }] }] });
const post = (over: Partial<BlogInput> = {}): BlogInput => ({
  id: "post_12345678",
  title: "Summer drills",
  slug: "summer-drills",
  summary: "Five drills.",
  coverPath: null,
  status: "published",
  publishDate: TODAY,
  body,
  ...over,
});

describe("draft vs published", () => {
  it("is live only when published and the date has come", () => {
    expect(postState(post(), TODAY)).toBe("live");
    expect(postState(post({ publishDate: "2026-12-18" }), TODAY)).toBe("scheduled");
    expect(postState(post({ status: "draft" }), TODAY)).toBe("draft");
    expect(postState(post({ publishDate: null }), TODAY)).toBe("draft");
  });
  it("lists only live posts, newest first", () => {
    const all = [
      post({ slug: "old", publishDate: "2026-01-01" }),
      post({ slug: "draft", status: "draft" }),
      post({ slug: "future", publishDate: "2027-01-01" }),
      post({ slug: "new" }),
    ];
    expect(livePosts(all, TODAY).map((p) => p.slug)).toEqual(["new", "old"]);
  });
});

describe("validatePost", () => {
  it("accepts a complete post", () => {
    expect(validatePost(post())).toEqual({});
  });
  it("lets a draft be unfinished, but needs a title and address", () => {
    expect(validatePost(post({ status: "draft", summary: "", body: emptyDoc(), publishDate: null }))).toEqual({});
    expect(Object.keys(validatePost(post({ status: "draft", title: " ", slug: "" })))).toEqual(["title", "slug"]);
  });
  it("needs a summary, body and date to publish", () => {
    const errors = validatePost(post({ summary: "", body: emptyDoc(), publishDate: null }));
    expect(Object.keys(errors).sort()).toEqual(["body", "publishDate", "summary"]);
  });
  it("refuses dates that don't exist", () => {
    expect(validatePost(post({ publishDate: "2026-02-30" })).publishDate).toBeDefined();
  });
});

describe("parsePost", () => {
  it("cleans what it receives", () => {
    const parsed = parsePost({ ...post(), title: " Hi ", coverPath: "https://evil.example/x.jpg", body: "<script>", extra: 1 });
    expect(parsed).toEqual(post({ title: "Hi", coverPath: null, body: emptyDoc() }));
  });
  it("refuses things that aren't posts", () => {
    for (const bad of [null, "x", {}, { ...post(), id: "../x" }, { ...post(), status: "live" }]) {
      expect(parsePost(bad)).toBeNull();
    }
  });
});

describe("fitWithin", () => {
  it("shrinks big photos and leaves small ones alone", () => {
    expect(fitWithin(4032, 3024, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3024, 4032, 1600)).toEqual({ width: 1200, height: 1600 });
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
  });
});
