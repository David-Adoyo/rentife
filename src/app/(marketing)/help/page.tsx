import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbs, pageMeta } from "@/lib/seo";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { ARTICLES, GROUPS } from "@/content/help";
import { HelpSearch } from "./HelpSearch";
import { placeholders } from "@/content/site";

export const metadata: Metadata = pageMeta({ title: "Help Centre", description: "How to set up Rentife, connect your M-Pesa Paybill or Till, match payments, send reminders and use the Android app.", path: "/help", absolute: false });

export default function Help() {
  return (
    <section className="mx-auto max-w-5xl px-6 py-16 sm:py-24">
      <JsonLd data={breadcrumbs([["Help centre", "/help"]])} />
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-pink-700">Help centre</p>
      <h1 className="mt-3 max-w-2xl text-4xl font-medium tracking-tight sm:text-5xl">How can we help?</h1>
      <p className="mt-4 max-w-2xl text-lg text-ink-600">Short guides for landlords, agents, caretakers and tenants.</p>
      <HelpSearch articles={ARTICLES.map((a) => ({ slug: a.slug, title: a.title, summary: a.summary, text: a.body.map((b) => ("p" in b ? b.p : "tip" in b ? b.tip : b.steps.join(" "))).join(" ") }))} />
      <div className="mt-12 grid gap-10 md:grid-cols-2">
        {GROUPS.map((g) => (
          <div key={g}>
            <h2 className="text-xl font-medium">{g}</h2>
            <ul className="mt-4 space-y-3">
              {ARTICLES.filter((a) => a.group === g).map((a) => (
                <li key={a.slug}>
                  <Link href={`/help/${a.slug}`} className="group block rounded-[1.25rem] bg-white p-5 shadow-soft hover:ring-2 hover:ring-plum-200">
                    <span className="flex items-center justify-between gap-3 font-medium text-plum-800">{a.title}<ArrowRight size={16} className="shrink-0 transition group-hover:translate-x-0.5" aria-hidden /></span>
                    <span className="mt-1 block text-sm text-ink-600">{a.summary}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-14 text-ink-600">Still stuck? Email <a href={`mailto:${placeholders.SUPPORT_EMAIL}`} className="font-medium text-plum-800 underline">{placeholders.SUPPORT_EMAIL}</a> or WhatsApp <a href={placeholders.SUPPORT_WHATSAPP_LINK} target="_blank" rel="noopener" className="font-medium text-plum-800 underline">{placeholders.SUPPORT_WHATSAPP}</a>. You can also check the <Link href="/status" className="text-plum-800 underline">status page</Link>.</p>
    </section>
  );
}
