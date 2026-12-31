import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Lightbulb } from "@phosphor-icons/react/dist/ssr";
import { GUIDES, guide } from "@/content/guides";
import { breadcrumbs, OG_IMAGE, pageMeta, SITE } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";

export const generateStaticParams = () => GUIDES.map((g) => ({ slug: g.slug }));
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const g = guide((await params).slug);
  if (!g) return {};
  return pageMeta({ title: `${g.seoTitle} | Rentife`, description: g.description, path: `/guides/${g.slug}`, type: "article", published: g.published, modified: g.updated });
}

const date = (d: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(d));

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const g = guide((await params).slug);
  if (!g) notFound();
  const related = g.related.map(guide).filter((x): x is NonNullable<typeof x> => !!x);
  const article = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: g.title,
    description: g.description,
    datePublished: g.published,
    dateModified: g.updated,
    inLanguage: "en-GB",
    mainEntityOfPage: `${SITE}/guides/${g.slug}`,
    image: `${SITE}${OG_IMAGE.url}`,
    author: { "@type": "Organization", name: "Rentife", url: SITE },
    publisher: { "@id": `${SITE}/#organization` },
    about: g.keyword,
  };
  return (
    <article className="mx-auto max-w-2xl px-6 py-16 sm:py-24">
      <JsonLd data={[article, breadcrumbs([["Guides", "/guides"], [g.title, `/guides/${g.slug}`]])]} />
      <nav aria-label="Breadcrumb" className="text-sm text-ink-600">
        <ol className="flex flex-wrap gap-1.5"><li><Link href="/" className="hover:text-plum-800">Home</Link> ›</li><li><Link href="/guides" className="hover:text-plum-800">Guides</Link> ›</li><li aria-current="page" className="truncate">{g.audience === "Everyone" ? "Guide" : `For ${g.audience.toLowerCase()}`}</li></ol>
      </nav>
      <h1 className="mt-6 text-4xl font-medium tracking-tight sm:text-[2.6rem] sm:leading-tight">{g.title}</h1>
      <p className="mt-4 text-sm text-ink-600">By the Rentife team · Updated <time dateTime={g.updated}>{date(g.updated)}</time> · {g.minutes} min read</p>
      <p className="mt-8 text-xl leading-relaxed text-ink-900">{g.intro}</p>
      <div className="mt-8 space-y-5 text-[17px] leading-relaxed">
        {g.body.map((b, i) =>
          "h2" in b ? <h2 key={i} className="pt-6 text-2xl font-medium tracking-tight">{b.h2}</h2>
          : "h3" in b ? <h3 key={i} className="pt-2 text-lg font-medium">{b.h3}</h3>
          : "p" in b ? <p key={i}>{b.p}</p>
          : "ul" in b ? <ul key={i} className="list-disc space-y-2 pl-6 marker:text-pink-500">{b.ul.map((x) => <li key={x}>{x}</li>)}</ul>
          : "ol" in b ? <ol key={i} className="list-decimal space-y-2 pl-6 marker:font-semibold marker:text-plum-800">{b.ol.map((x) => <li key={x}>{x}</li>)}</ol>
          : "tip" in b ? <p key={i} className="flex gap-3 rounded-[1.25rem] bg-plum-100 p-5 text-plum-900"><Lightbulb size={22} className="mt-0.5 shrink-0" aria-hidden />{b.tip}</p>
          : <p key={i} className="rounded-[1.25rem] border border-line bg-white p-5">{b.cta.text} <Link href={b.cta.href} className="inline-flex items-center gap-1 font-medium text-plum-800 underline">{b.cta.label}<ArrowRight size={14} aria-hidden /></Link></p>)}
      </div>
      <aside className="mt-14 rounded-[1.5rem] bg-plum-800 p-7 text-white">
        <p className="text-lg font-medium">Let Rentife do the routine work</p>
        <p className="mt-2 text-white/85">Automatic M-Pesa matching, instant receipts and a clear view of who owes. Rent goes straight to your own Paybill or Till, and there’s nothing to pay until your free trial ends.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/book-setup" className="btn btn-light">Book a free setup</Link>
          {g.product.map((p) => <Link key={p.href} href={p.href} className="btn h-11 border border-white/40 text-white">{p.label}</Link>)}
        </div>
      </aside>
      {related.length > 0 && (
        <section className="mt-14 border-t border-line pt-8">
          <h2 className="text-xl font-medium">Related guides</h2>
          <ul className="mt-4 space-y-3">{related.map((r) => <li key={r.slug}><Link href={`/guides/${r.slug}`} className="text-plum-800 underline">{r.title}</Link></li>)}</ul>
        </section>
      )}
    </article>
  );
}
