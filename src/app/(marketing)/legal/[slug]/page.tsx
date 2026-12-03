import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment, type ReactNode } from "react";
import { Eyebrow, Placeholder } from "@/components/primitives";
import { CONTACT, DOCS, LEGAL_EFFECTIVE, LEGAL_VERSION, legalDoc, SUBPROCESSORS } from "@/content/legal";
import { breadcrumbs, pageMeta } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";

export const generateStaticParams = () => DOCS.map((d) => ({ slug: d.slug }));
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const d = legalDoc((await params).slug);
  return d ? pageMeta({ title: d.title, description: d.description, path: `/legal/${d.slug}`, absolute: false }) : {};
}

/** Company details not yet filled in ({{LIKE_THIS}}) are shown highlighted; email addresses become links. */
function rich(text: string): ReactNode {
  return text.split(/(\{\{[A-Z_]+\}\}|support@rentife\.co\.ke|info@rentife\.co\.ke)/g).map((part, i) =>
    /^\{\{[A-Z_]+\}\}$/.test(part) ? <Placeholder key={i}>{part}</Placeholder>
    : part === CONTACT.support || part === CONTACT.info ? <a key={i} href={`mailto:${part}`} className="font-medium text-plum-800 underline">{part}</a>
    : <Fragment key={i}>{part}</Fragment>);
}
const anchor = (h: string) => h.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export default async function Legal({ params }: { params: Promise<{ slug: string }> }) {
  const d = legalDoc((await params).slug);
  if (!d) notFound();
  const others = DOCS.filter((x) => x.slug !== d.slug);
  return (
    <section className="container-x max-w-3xl pb-24 pt-36 sm:pt-44">
      <JsonLd data={breadcrumbs([[d.title, `/legal/${d.slug}`]])} />
      <Eyebrow>Legal and privacy</Eyebrow>
      <h1 className="display-2 mt-4">{d.title}</h1>
      <p className="mt-4 text-ink-600">Version {LEGAL_VERSION} · Effective {LEGAL_EFFECTIVE}</p>

      <div className="mt-8 rounded-[2rem] bg-plum-100 p-7 text-plum-900">
        <p className="font-medium">In short</p>
        <ul className="mt-3 list-disc space-y-2 pl-5">{d.summary.map((s) => <li key={s}>{s}</li>)}</ul>
        <p className="mt-4 text-sm">This summary helps you read the document; the full text below is what applies.</p>
      </div>

      <nav aria-label="Contents" className="mt-10">
        <p className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-600">Contents</p>
        <ol className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">{d.sections.map((s) => <li key={s.h}><a href={`#${anchor(s.h)}`} className="text-plum-800 hover:underline">{s.h}</a></li>)}</ol>
      </nav>

      <div className="mt-10 space-y-10 rounded-[2rem] bg-white p-7 leading-relaxed shadow-soft sm:p-10">
        {d.sections.map((s) => (
          <section key={s.h} id={anchor(s.h)} className="scroll-mt-32">
            <h2 className="text-xl font-medium">{s.h}</h2>
            <div className="mt-3 space-y-3 text-ink-900">
              {s.blocks.map((b, i) => "p" in b ? <p key={i}>{rich(b.p)}</p>
                : <ul key={i} className="list-disc space-y-2 pl-5 marker:text-pink-500">{b.ul.map((x) => <li key={x}>{rich(x)}</li>)}</ul>)}
            </div>
            {d.slug === "dpa" && s.h.startsWith("Annex 1") && (
              <p className="mt-3 text-sm text-ink-600">{SUBPROCESSORS.length} sub-processors. Changes are announced here and by email at least 30 days in advance.</p>
            )}
          </section>
        ))}
      </div>

      <div className="mt-10 rounded-[2rem] border border-line p-7">
        <p className="font-medium">These documents work together</p>
        <p className="mt-2 text-ink-600">The Terms of Service are the agreement between you and Rentife. The Data Processing Agreement and the Privacy Notice form part of it.</p>
        <ul className="mt-4 flex flex-wrap gap-3">{others.map((o) => <li key={o.slug}><Link href={`/legal/${o.slug}`} className="btn btn-outline">{o.title}</Link></li>)}</ul>
        <p className="mt-5 text-sm text-ink-600">Questions: {rich(CONTACT.support)} (privacy, support and notices) or {rich(CONTACT.info)} (general enquiries).</p>
      </div>
    </section>
  );
}
