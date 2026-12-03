import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { GUIDES } from "@/content/guides";
import { breadcrumbs, pageMeta } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";

export const metadata: Metadata = pageMeta({
  title: "Rental Property Management Guides for Kenya | Rentife",
  description: "Practical guides for Kenyan landlords, letting agents and diaspora owners: rent collection, M-Pesa reconciliation, arrears, records and rental income tax.",
  path: "/guides",
});

const groups = ["Landlords", "Agents", "Diaspora owners", "Everyone"] as const;
const heading: Record<(typeof groups)[number], string> = { Landlords: "For landlords", Agents: "For letting agents and property managers", "Diaspora owners": "For diaspora owners", Everyone: "For everyone" };

export default function Guides() {
  return (
    <section className="mx-auto max-w-5xl px-6 py-16 sm:py-24">
      <JsonLd data={breadcrumbs([["Guides", "/guides"]])} />
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-pink-700">Guides</p>
      <h1 className="mt-3 max-w-3xl text-4xl font-medium tracking-tight sm:text-5xl">Guides to managing rental property in Kenya</h1>
      <p className="mt-4 max-w-2xl text-lg text-ink-600">Rent collection, M-Pesa reconciliation, arrears, records and tax, explained plainly for landlords, agents and owners living abroad.</p>
      {groups.map((g) => {
        const list = GUIDES.filter((x) => x.audience === g);
        if (!list.length) return null;
        return (
          <div key={g} className="mt-12">
            <h2 className="text-2xl font-medium">{heading[g]}</h2>
            <ul className="mt-5 grid gap-4 md:grid-cols-2">
              {list.map((a) => (
                <li key={a.slug}>
                  <Link href={`/guides/${a.slug}`} className="group block h-full rounded-[1.5rem] bg-white p-6 shadow-soft hover:ring-2 hover:ring-plum-200">
                    <span className="flex items-start justify-between gap-3 text-lg font-medium text-plum-800">{a.title}<ArrowRight size={18} className="mt-1 shrink-0 transition group-hover:translate-x-0.5" aria-hidden /></span>
                    <span className="mt-2 block text-ink-600">{a.description}</span>
                    <span className="mt-3 block text-sm text-ink-600">{a.minutes} min read</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
