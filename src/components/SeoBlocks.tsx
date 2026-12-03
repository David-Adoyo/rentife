import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { SplitHeading } from "@/components/primitives";
import { GUIDES } from "@/content/guides";

/**
 * Plain-English detail sections for the audience pages (SEO masterplan §5): what Rentife does for each search
 * topic, in the words people search with. Only features that exist in the product.
 */
export function TopicGrid({ eyebrow, title, intro, topics }: { eyebrow: string; title: string; intro: ReactNode; topics: { h: string; text: ReactNode }[] }) {
  return (
    <section className="container-x pt-24 sm:pt-32">
      <SplitHeading eyebrow={eyebrow} title={title}>{intro}</SplitHeading>
      <div className="mt-12 grid gap-x-10 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
        {topics.map((t) => (
          <div key={t.h}>
            <h3 className="text-xl font-medium">{t.h}</h3>
            <div className="mt-2 leading-relaxed text-ink-600">{t.text}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Internal links to the guides most relevant to a page. */
export function GuideLinks({ slugs, title = "Guides for you" }: { slugs: string[]; title?: string }) {
  const list = slugs.map((s) => GUIDES.find((g) => g.slug === s)).filter((g): g is NonNullable<typeof g> => !!g);
  return (
    <section className="container-x pt-24 sm:pt-32">
      <SplitHeading eyebrow="Guides" title={title}>
        Practical, plain-English guides. <Link href="/guides" className="font-medium text-plum-800 underline">See all guides</Link>
      </SplitHeading>
      <ul className="mt-10 grid gap-4 md:grid-cols-3">
        {list.map((g) => (
          <li key={g.slug}>
            <Link href={`/guides/${g.slug}`} className="group flex h-full flex-col rounded-[1.5rem] bg-white p-6 shadow-soft hover:ring-2 hover:ring-plum-200">
              <span className="text-lg font-medium text-plum-800">{g.title}</span>
              <span className="mt-2 flex-1 text-ink-600">{g.description}</span>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-plum-800">Read the guide <ArrowRight size={14} className="transition group-hover:translate-x-0.5" aria-hidden /></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export const inlineLink = (href: string, text: string) => <Link href={href} className="font-medium text-plum-800 underline">{text}</Link>;
