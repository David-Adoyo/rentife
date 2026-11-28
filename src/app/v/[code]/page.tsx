import type { Metadata } from "next";
import Image from "next/image";
import { CheckCircle, XCircle } from "@phosphor-icons/react/dist/ssr";
import { createClient } from "@supabase/supabase-js";
import { dateKE, ksh } from "@/lib/money";

export const metadata: Metadata = { title: "Check a rent history letter", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Public check for rent history letters: confirms what the letter says, nothing more. */
export default async function VerifyLetter({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const { data } = /^[A-Za-z2-9]{8}$/.test(code) ? await supabase.rpc("verify_letter", { p_code: code }) : { data: null };
  const r = (data as { issued: string; tenant: string; property: string; summary: { start: string; end: string | null; rent: number; charged: number; onTime: number; late: number; unpaid: number } }[] | null)?.[0];
  return (
    <main className="flex min-h-dvh items-center justify-center bg-cream-100 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2">
          <Image src="/brand/rentife-mark.png" alt="" width={491} height={502} className="h-8 w-auto" />
          <Image src="/brand/rentife-wordmark.png" alt="Rentife" width={409} height={101} className="h-6 w-auto" />
        </div>
        <div className="rounded-[2rem] bg-white p-7 text-center shadow-soft">
          {r ? <CheckCircle size={48} className="mx-auto text-paid" weight="fill" aria-hidden /> : <XCircle size={48} className="mx-auto text-overdue" weight="fill" aria-hidden />}
          <h1 className="mt-3 text-xl font-medium">{r ? "Genuine letter" : "Letter not found"}</h1>
          {r && (
            <dl className="mt-5 space-y-2 text-left text-sm">
              <div className="flex justify-between gap-3"><dt className="text-ink-600">Issued</dt><dd>{dateKE(r.issued)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-600">Tenant</dt><dd className="text-right">{r.tenant}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-600">Property</dt><dd className="text-right">{r.property}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-600">Tenancy from</dt><dd>{dateKE(r.summary.start)}{r.summary.end ? ` to ${dateKE(r.summary.end)}` : ""}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-600">Rent</dt><dd className="num">{ksh(r.summary.rent)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-600">Paid on time</dt><dd className="num">{r.summary.onTime} of {r.summary.charged} months</dd></div>
            </dl>
          )}
        </div>
      </div>
    </main>
  );
}
