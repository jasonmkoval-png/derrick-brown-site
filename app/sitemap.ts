import type { MetadataRoute } from "next";
import { getLivePosts } from "@/lib/blog/public";
import { SITE_URL, VIRTUAL_PROGRAMS_URL } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE_URL}/book`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/policies`, changeFrequency: "yearly", priority: 0.3 },
  ];
  // THE CODE, when it's served from this site.
  if (VIRTUAL_PROGRAMS_URL.startsWith("/")) {
    pages.push({ url: `${SITE_URL}${VIRTUAL_PROGRAMS_URL}`, changeFrequency: "monthly", priority: 0.6 });
  }
  // Published blog posts (drafts and scheduled posts are never included).
  const posts = await getLivePosts();
  if (posts.length > 0) pages.push({ url: `${SITE_URL}/blog`, changeFrequency: "weekly", priority: 0.7 });
  for (const p of posts) {
    pages.push({ url: `${SITE_URL}/blog/${p.slug}`, lastModified: p.updatedAt, changeFrequency: "monthly", priority: 0.6 });
  }
  return pages;
}
