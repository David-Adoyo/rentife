import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbs, pageMeta } from "@/lib/seo";
import { caseStudies } from "@/content/case-studies";

export const metadata: Metadata = pageMeta({
  title: "Customer Stories | Rentife",
  description: "How Kenyan landlords, agencies and diaspora owners use Rentife to track rent, reconcile M-Pesa payments and report to owners, in their own words.",
  path: "/customers",
});

export default function Customers() {
  if (!caseStudies.length) notFound();
  return (
    <section className="container-x pb-24 pt-14 sm:pt-20">
      <JsonLd data={breadcrumbs([["Customer stories", "/customers"]])} />
      <h1 className="display-1 text-balance">Customer stories</h1>
      <p className="lead mt-5 max-w-2xl">Real Rentife customers, in their own words.</p>
      <ul className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {caseStudies.map((c) => (
          <li key={c.slug}>
            <Link href={`/customers/${c.slug}`} className="flex h-full flex-col rounded-[1.5rem] bg-white p-6 shadow-soft hover:ring-2 hover:ring-plum-200">
              <span className="text-sm font-semibold text-pink-700">{c.audience} · {c.location}</span>
              <span className="mt-3 text-lg font-medium text-plum-800">{c.headline}</span>
              <span className="mt-2 flex-1 text-ink-600">{c.customer}, {c.portfolio}</span>
              <span className="mt-4 text-sm font-medium text-plum-800 underline">Read the story</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
