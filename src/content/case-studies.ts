/**
 * Customer case studies. Only real customers who have given written permission go here: never invent names,
 * quotes, figures or results. Every figure must come from the customer's own Rentife records or their words.
 * /customers and each case study page appear (and join the sitemap) as soon as this list has an entry.
 * What to collect: see docs/CASE_STUDIES.md.
 */
export type CaseStudy = {
  slug: string;                 // URL: /customers/<slug>
  customer: string;             // name as the customer wants it shown
  audience: "Landlord" | "Agency" | "Diaspora owner" | "Institutional landlord";
  location: string;             // e.g. "Kasarani, Nairobi"
  portfolio: string;            // e.g. "3 buildings, 46 units", in the customer's words
  headline: string;             // one-line result, e.g. "Month-end reconciliation went from two days to an hour"
  summary: string;              // meta description, ≤ 160 characters
  quote: { text: string; name: string; role: string };
  before: string[];             // how they worked before Rentife
  after: string[];              // what changed, with figures only if the customer confirmed them
  features: string[];           // Rentife features they use
  published: string;            // ISO date
  permission: string;           // how and when written permission was given (kept for the record, not shown)
};

export const caseStudies: CaseStudy[] = [];
export const caseStudy = (slug: string) => caseStudies.find((c) => c.slug === slug);
