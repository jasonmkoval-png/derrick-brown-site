import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Private or personal pages: keep them out of search results.
      disallow: ["/admin", "/account", "/book/confirmation", "/book/cancelled"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
