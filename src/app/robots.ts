import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Особисті й службові сторінки: у них ще й meta robots noindex
      disallow: ["/admin", "/checkout", "/profile", "/favorites", "/api/"],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
