import { beforeEach, describe, expect, it, vi } from "vitest";

// Stand-ins: no real database is touched.
vi.mock("server-only", () => ({}));
const revalidateTag = vi.fn();
vi.mock("next/cache", () => ({ revalidateTag, cacheTag: vi.fn(), cacheLife: vi.fn() }));

let admin: boolean;
let saveError: { code: string } | null;
const upsert = vi.fn();
const removeRow = vi.fn();
const removeFiles = vi.fn();
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    rpc: async () => ({ data: admin, error: null }),
    from: () => ({
      upsert: (row: unknown) => {
        upsert(row);
        return { select: async () => ({ data: saveError ? null : [{ id: "x" }], error: saveError }) };
      },
      delete: () => ({
        eq: (_: string, id: string) => {
          removeRow(id);
          return { select: async () => ({ data: [{ id }], error: null }) };
        },
      }),
    }),
    storage: { from: () => ({ list: async () => ({ data: [{ name: "a.jpg" }], error: null }), remove: removeFiles }) },
  }),
}));

const { DELETE, POST } = await import("./route");

const text = { type: "paragraph", content: [{ type: "text", text: "Hi" }] };
const post = {
  id: "post_12345678",
  title: "Summer drills",
  slug: "summer-drills",
  summary: "Five drills.",
  coverPath: null,
  status: "published",
  publishDate: "2026-12-17",
  body: { type: "doc", content: [text, { type: "script" }] },
};
const request = (method: string, body: unknown, token: string | null = "token") =>
  new Request("http://localhost/api/blog", {
    method,
    body: JSON.stringify(body),
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });

beforeEach(() => {
  vi.clearAllMocks();
  admin = true;
  saveError = null;
  removeFiles.mockResolvedValue({ error: null });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("blog API", () => {
  it("refuses visitors and customers", async () => {
    expect((await POST(request("POST", post, null))).status).toBe(401);
    expect((await DELETE(request("DELETE", { id: post.id }, null))).status).toBe(401);
    admin = false;
    expect((await POST(request("POST", post))).status).toBe(401);
    expect((await DELETE(request("DELETE", { id: post.id }))).status).toBe(401);
    expect(upsert).not.toHaveBeenCalled();
    expect(removeRow).not.toHaveBeenCalled();
  });

  it("saves a cleaned post and refreshes the site", async () => {
    expect((await POST(request("POST", post))).status).toBe(200);
    expect(upsert.mock.calls[0][0].body).toEqual({ type: "doc", content: [text] });
    expect(revalidateTag).toHaveBeenCalledWith("blog", { expire: 0 });
  });

  it("won't publish an unfinished post", async () => {
    expect((await POST(request("POST", { ...post, summary: "" }))).status).toBe(400);
    expect(upsert).not.toHaveBeenCalled();
  });

  it("explains a web address that's already used", async () => {
    saveError = { code: "23505" };
    const res = await POST(request("POST", post));
    expect(res.status).toBe(409);
    expect((await res.json()).message).toContain("already uses this web address");
  });

  it("deletes a post and its photos", async () => {
    expect((await DELETE(request("DELETE", { id: post.id }))).status).toBe(200);
    expect(removeRow).toHaveBeenCalledWith(post.id);
    expect(removeFiles).toHaveBeenCalledWith([`${post.id}/a.jpg`]);
    expect(revalidateTag).toHaveBeenCalled();
  });
});
