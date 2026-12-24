import type { MetadataRoute } from "next";
import { SITE } from "@/lib/seo";

/**
 * Public marketing pages, guides, help and public listings (/l/) are crawlable. The landlord app, tenant portal,
 * receipt/letter checks, sign-in pages, the admin console and APIs are not (they are also noindex or private).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin", "/app", "/p/", "/r/", "/v/", "/auth/", "/invite/", "/login", "/signup", "/forgot-password", "/reset-password"],
    },
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}
