import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { ksh } from "@/lib/money";

export const dynamic = "force-dynamic";
type L = { title: string; description: string; rent: number; amenities: string[]; contact_phone: string | null; property: string; estate: string | null; unit_type: string; org: string };
async function load(slug: string): Promise<L | null> {
  if (!/^[a-z0-9-]{4,80}$/.test(slug)) return null;
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const { data } = await supabase.rpc("listing_by_slug", { p_slug: slug });
  return (data as L[] | null)?.[0] ?? null;
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const l = await load((await params).slug);
  return l ? { title: `${l.title} · ${ksh(l.rent)}/month`, description: `${l.property}${l.estate ? `, ${l.estate}` : ""}. ${l.description}`.slice(0, 160) } : { title: "Listing" };
}

/** Public listing page (masterplan §7.15). Shows only what the landlord chose to publish. */
export default async function Listing({ params }: { params: Promise<{ slug: string }> }) {
  const l = await load((await params).slug);
  if (!l) notFound();
  const wa = l.contact_phone ? `https://wa.me/${l.contact_phone.replace(/\D/g, "").replace(/^0/, "254")}?text=${encodeURIComponent(`Hello, I saw "${l.title}" on Rentife. Is it still available?`)}` : null;
  return (
    <main className="min-h-dvh bg-cream-100 px-4 py-10">
      <article className="mx-auto max-w-xl rounded-[2rem] bg-white p-7 shadow-soft">
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-pink-700">To let · {l.property}{l.estate ? `, ${l.estate}` : ""}</p>
        <h1 className="mt-2 text-3xl font-medium tracking-tight">{l.title}</h1>
        <p className="num mt-3 text-3xl font-semibold text-plum-800">{ksh(l.rent)} <span className="text-base font-normal text-ink-600">per month</span></p>
        {l.description && <p className="mt-4 whitespace-pre-wrap">{l.description}</p>}
        {!!l.amenities.length && <ul className="mt-4 flex flex-wrap gap-2">{l.amenities.map((a) => <li key={a} className="rounded-full bg-cream-100 px-3 py-1 text-sm">{a}</li>)}</ul>}
        <div className="mt-6 flex flex-wrap gap-3">
          {wa && <a href={wa} className="btn btn-primary h-12">WhatsApp the landlord</a>}
          {l.contact_phone && <a href={`tel:${l.contact_phone}`} className="btn btn-outline h-12">Call {l.contact_phone}</a>}
        </div>
        <p className="mt-6 text-xs text-ink-600">Listed by {l.org} with</p>
        <a href="/" className="mt-1 inline-flex items-center gap-1.5"><Image src="/brand/rentife-mark.png" alt="" width={491} height={502} className="h-5 w-auto" priority /><Image src="/brand/rentife-wordmark.png" alt="Rentife" width={409} height={101} className="h-4 w-auto" priority /></a>
      </article>
    </main>
  );
}
