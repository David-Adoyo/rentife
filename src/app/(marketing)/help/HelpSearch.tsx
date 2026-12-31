"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { placeholders } from "@/content/site";

type Item = { slug: string; title: string; summary: string; text: string };

/** Search across the help articles, in the browser: every word typed must appear; matches in the title come first. */
export function HelpSearch({ articles }: { articles: Item[] }) {
  const [q, setQ] = useState("");
  const id = useId();
  const words = q.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
  const hits = !words.length ? [] : articles
    .filter((a) => { const all = `${a.title} ${a.summary} ${a.text}`.toLowerCase(); return words.every((w) => all.includes(w)); })
    .sort((a, b) => Number(words.every((w) => b.title.toLowerCase().includes(w))) - Number(words.every((w) => a.title.toLowerCase().includes(w))));
  return (
    <div className="mt-8 max-w-2xl" role="search">
      <label htmlFor={id} className="font-medium">Search the help centre</label>
      <input id={id} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. receipt, caretaker, Till" autoComplete="off"
        className="mt-2 block h-12 w-full rounded-[6px] border border-line bg-white px-4 text-base outline-none focus:border-plum-800 focus:ring-2 focus:ring-pink-500/30" />
      <div aria-live="polite">
        {words.length > 0 && (hits.length ? (
          <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-white px-5">
            {hits.slice(0, 6).map((a) => <li key={a.slug}><Link href={`/help/${a.slug}`} className="block py-3.5"><span className="font-medium text-plum-800 underline underline-offset-4">{a.title}</span><span className="mt-0.5 block text-sm text-ink-600">{a.summary}</span></Link></li>)}
          </ul>
        ) : <p className="mt-3 text-ink-600">Nothing found for “{q}”. Try another word, or <a href={placeholders.SUPPORT_WHATSAPP_LINK} target="_blank" rel="noopener" className="font-medium text-plum-800 underline">ask us on WhatsApp</a>.</p>)}
      </div>
    </div>
  );
}
