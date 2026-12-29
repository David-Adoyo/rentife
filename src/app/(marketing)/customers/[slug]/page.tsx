import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbs, pageMeta, SITE } from "@/lib/seo";
import { caseStudies, caseStudy } from "@/content/case-studies";
import { FinalCta } from "@/components/Sections";

export const generateStaticParams = () => caseStudies.map((c) => ({ slug: c.slug }));
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = caseStudy((await params).slug);
  return c ? pageMeta({ title: `${c.customer}: ${c.headline} | Rentife`, description: c.summary, path: `/customers/${c.slug}`, type: "article", published: c.published }) : {};
}

export default async function CaseStudyPage({ params }: { params: Promise<{ slug: string }> }) {
  const c = caseStudy((await params).slug);
  if (!c) notFound();
  const list = (title: string, items: string[]) => (
    <div className="rounded-[1.5rem] bg-white p-6 shadow-soft">
      <h2 className="text-xl font-medium">{title}</h2>
      <ul className="mt-4 list-disc space-y-2 pl-5 text-ink-600 marker:text-pink-500">{items.map((i) => <li key={i}>{i}</li>)}</ul>
    </div>
  );
  return (
    <>
      <article className="mx-auto max-w-3xl px-6 pb-8 pt-14 sm:pt-20">
        <JsonLd data={[breadcrumbs([["Customer stories", "/customers"], [c.customer, `/customers/${c.slug}`]]),
          { "@context": "https://schema.org", "@type": "Article", headline: c.headline, description: c.summary, datePublished: c.published, mainEntityOfPage: `${SITE}/customers/${c.slug}`, publisher: { "@id": `${SITE}/#organization` } }]} />
        <p className="text-sm font-semibold text-pink-700">{c.audience} · {c.location} · {c.portfolio}</p>
        <h1 className="display-2 mt-4 text-balance">{c.headline}</h1>
        <p className="lead mt-4">{c.customer}</p>
        <blockquote className="mt-10 rounded-[1.5rem] bg-plum-800 p-7 text-xl leading-relaxed text-white">
          “{c.quote.text}”
          <footer className="mt-4 text-base text-white/80">{c.quote.name}, {c.quote.role}</footer>
        </blockquote>
        <div className="mt-8 grid gap-5 md:grid-cols-2">{list("Before Rentife", c.before)}{list("With Rentife", c.after)}</div>
        <p className="mt-8 text-ink-600">Features used: {c.features.join(", ")}. <Link href="/customers" className="font-medium text-plum-800 underline">More customer stories</Link></p>
      </article>
      <FinalCta />
    </>
  );
}
