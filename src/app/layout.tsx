import type { Metadata, Viewport } from "next";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import { OG_IMAGE, SITE } from "@/lib/seo";
import { fromRate, lowestRate, tiers } from "@/content/pricing";
import { JsonLd } from "@/components/seo/JsonLd";
import { Analytics } from "@/components/seo/Analytics";
import { socials } from "@/content/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  // No canonical here: a layout canonical is inherited by every page (it used to point all pages at "/").
  title: {
    default: "Rentife | Property Management & Rent Collection in Kenya",
    template: "%s | Rentife",
  },
  description:
    "Property management and rent collection software for Kenyan landlords, agents and diaspora owners: automatic M-Pesa matching, instant receipts and arrears tracking.",
  applicationName: "Rentife",
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "Rentife | Property Management & Rent Collection in Kenya",
    description: "Rent collection, M-Pesa reconciliation, receipts and records for Kenyan landlords, agents and diaspora owners.",
    siteName: "Rentife",
    locale: "en_KE",
    type: "website",
    images: [OG_IMAGE],
  },
  twitter: { card: "summary_large_image", images: [OG_IMAGE.url] },
  // Google Search Console: set NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION (the content of Google's meta tag) in Vercel.
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } : undefined,
};

export const viewport: Viewport = {
  themeColor: "#4a2052",
  width: "device-width",
  initialScale: 1,
};

// Site-wide structured data: who publishes the site, the site itself and the product. Only facts shown on the site.
const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE}/#organization`,
    name: "Rentife",
    url: SITE,
    logo: `${SITE}/icon-512.png`,
    email: "info@rentife.co.ke",
    telephone: "+254706277598",
    contactPoint: [{ "@type": "ContactPoint", contactType: "customer support", email: "support@rentife.co.ke", telephone: "+254706277598", areaServed: "KE", availableLanguage: ["English", "Swahili"] }],
    areaServed: { "@type": "Country", name: "Kenya" },
    ...(socials.length ? { sameAs: socials.map((s) => s.url) } : {}),
  },
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE}/#website`,
    name: "Rentife",
    url: SITE,
    inLanguage: "en-GB",
    publisher: { "@id": `${SITE}/#organization` },
  },
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": `${SITE}/#software`,
    name: "Rentife",
    applicationCategory: "BusinessApplication",
    applicationSubCategory: "Property management software",
    operatingSystem: "Web, Android",
    url: SITE,
    description: "Property management and rent collection software for Kenya: automatic M-Pesa matching and reconciliation, instant receipts, arrears tracking, owner statements and records for landlords, agents and diaspora owners.",
    areaServed: { "@type": "Country", name: "Kenya" },
    publisher: { "@id": `${SITE}/#organization` },
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "KES",
      lowPrice: lowestRate,
      highPrice: fromRate,
      offerCount: tiers.length,
      description: "Per occupied unit per month, excluding VAT; the portfolio's band sets one rate for all occupied units, custom quotes from 200 units. Vacant units free, free setup.",
      url: `${SITE}/pricing`,
    },
  },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body>
        {children}
        <JsonLd data={jsonLd} />
        <Analytics />
      </body>
    </html>
  );
}
