import type { Metadata } from "next";

/**
 * SEO helpers (SEO masterplan §6–7). Every indexable page gets its own title, description, self-referencing
 * canonical, Open Graph and Twitter tags. Never set a canonical in a layout: children inherit it, which once
 * pointed every page at the homepage.
 */
export const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://rentife.co.ke").replace(/\/$/, "");
export const OG_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: "Rentife: property management and rent collection in Kenya" };

export function pageMeta({ title, description, path, type = "website", absolute = true, noindex = false, published, modified }: {
  title: string; description: string; path: string; type?: "website" | "article"; absolute?: boolean; noindex?: boolean;
  published?: string; modified?: string;
}): Metadata {
  return {
    title: absolute ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    robots: noindex ? { index: false, follow: true } : undefined,
    openGraph: {
      title, description, url: path, type, siteName: "Rentife", locale: "en_KE", images: [OG_IMAGE],
      ...(type === "article" ? { publishedTime: published, modifiedTime: modified ?? published, authors: ["Rentife"] } : {}),
    },
    twitter: { card: "summary_large_image", title, description, images: [OG_IMAGE.url] },
  };
}

/** BreadcrumbList for a page: [["Guides", "/guides"], ["Title", "/guides/x"]] (Home is added). */
/** FAQPage data for questions that are visible on the page (answers as plain text). */
export const faqPage = (items: { q: string; a: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: items.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
});

export const breadcrumbs = (items: [string, string][]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [["Home", "/"] as [string, string], ...items].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE}${path === "/" ? "" : path}` })),
});
