import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Lightbulb } from "@phosphor-icons/react/dist/ssr";
import { ARTICLES, article } from "@/content/help";
import { placeholders } from "@/content/site";

export const generateStaticParams = () => ARTICLES.map((a) => ({ slug: a.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const a = article((await params).slug);
  return a ? pageMeta({ title: `${a.title} | Rentife Help`, description: a.summary, path: `/help/${a.slug}` }) : { title: "Help" };
}

export default async function HelpArticle({ params }: { params: Promise<{ slug: string }> }) {
  const a = article((await params).slug);
  if (!a) notFound();
  const related = ARTICLES.filter((x) => x.group === a.group && x.slug !== a.slug).slice(0, 3);
  return (
    <article className="mx-auto max-w-2xl px-6 py-16 sm:py-24">
      <Link href="/help" className="text-sm text-ink-600 hover:text-plum-800">‹ Help centre</Link>
      <p className="mt-6 text-sm font-semibold uppercase tracking-[0.18em] text-pink-700">{a.group}</p>
      <h1 className="mt-3 text-4xl font-medium tracking-tight">{a.title}</h1>
      <p className="mt-4 text-lg text-ink-600">{a.summary}</p>
      <div className="mt-10 space-y-6 text-[17px] leading-relaxed">
        {a.body.map((b, i) =>
          "p" in b ? <p key={i}>{b.p}</p>
          : "steps" in b ? <ol key={i} className="list-decimal space-y-3 pl-6 marker:font-semibold marker:text-plum-800">{b.steps.map((s) => <li key={s}>{s}</li>)}</ol>
          : <p key={i} className="flex gap-3 rounded-[1.25rem] bg-plum-100 p-5 text-plum-900"><Lightbulb size={22} className="mt-0.5 shrink-0" aria-hidden />{b.tip}</p>)}
      </div>
      {related.length > 0 && (
        <aside className="mt-14 border-t border-line pt-8">
          <h2 className="font-medium">Related</h2>
          <ul className="mt-3 space-y-2">{related.map((r) => <li key={r.slug}><Link href={`/help/${r.slug}`} className="text-plum-800 underline">{r.title}</Link></li>)}</ul>
        </aside>
      )}
      <p className="mt-10 text-sm text-ink-600">Need more help? Email <a href={`mailto:${placeholders.SUPPORT_EMAIL}`} className="font-medium text-plum-800 underline">{placeholders.SUPPORT_EMAIL}</a>.</p>
    </article>
  );
}
