import type { MetadataRoute } from "next";
import { SITE_URL, VIRTUAL_PROGRAMS_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE_URL}/book`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/policies`, changeFrequency: "yearly", priority: 0.3 },
  ];
  // THE CODE, when it's served from this site.
  if (VIRTUAL_PROGRAMS_URL.startsWith("/")) {
    pages.push({ url: `${SITE_URL}${VIRTUAL_PROGRAMS_URL}`, changeFrequency: "monthly", priority: 0.6 });
  }
  return pages;
}
