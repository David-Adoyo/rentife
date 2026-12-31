import type { MetadataRoute } from "next";
import { ARTICLES } from "@/content/help";
import { GUIDES } from "@/content/guides";
import { caseStudies } from "@/content/case-studies";
import { SITE } from "@/lib/seo";

/** Every public, canonical, indexable page (SEO masterplan §7). Private areas are excluded and noindex. */
const UPDATED = "2026-12-03";
const TODAY = "2026-12-31"; // pages changed in the conversion and trust update

export default function sitemap(): MetadataRoute.Sitemap {
  const page = (path: string, priority: number, changeFrequency: "weekly" | "monthly" | "yearly" = "monthly", lastModified = UPDATED) =>
    ({ url: `${SITE}${path}`, lastModified, changeFrequency, priority });
  return [
    page("/", 1, "weekly", TODAY),
    page("/for-landlords", 0.9),
    page("/for-agents", 0.9),
    page("/for-institutional-landlords", 0.8),
    page("/for-diaspora-owners", 0.9),
    page("/how-it-works", 0.8),
    page("/demo", 0.8, "monthly", TODAY),
    page("/pricing", 0.8, "monthly", TODAY),
    page("/security", 0.7, "monthly", TODAY),
    page("/guides", 0.8, "weekly"),
    ...GUIDES.map((g) => page(`/guides/${g.slug}`, 0.7, "monthly", g.updated)),
    ...(caseStudies.length ? [page("/customers", 0.7), ...caseStudies.map((c) => page(`/customers/${c.slug}`, 0.6, "yearly", c.published))] : []),
    page("/book-setup", 0.6),
    page("/help", 0.5),
    ...ARTICLES.map((a) => page(`/help/${a.slug}`, 0.4)),
    page("/legal/terms", 0.3, "yearly"),
    page("/legal/privacy", 0.3, "yearly"),
    page("/legal/dpa", 0.3, "yearly"),
    page("/status", 0.2, "weekly"),
  ];
}
