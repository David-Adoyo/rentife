import type { Metadata } from "next";
import Image from "next/image";
import { CheckCircle, XCircle } from "@phosphor-icons/react/dist/ssr";
import { createClient } from "@supabase/supabase-js";
import { ksh, dateKE } from "@/lib/money";

export const metadata: Metadata = { title: "Check a receipt", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Public receipt check (masterplan §7.4): shows only the number, amount, date, property and whether it's valid. */
export default async function VerifyReceipt({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const ok = /^[A-Za-z2-9]{8}$/.test(code);
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const { data } = ok ? await supabase.rpc("verify_receipt", { p_code: code }) : { data: null };
  const r = (data as { number: string; amount: number; paid_on: string; property: string; valid: boolean }[] | null)?.[0];
  return (
    <main className="flex min-h-dvh items-center justify-center bg-cream-100 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2">
          <Image src="/brand/rentife-mark.png" alt="" width={491} height={502} className="h-8 w-auto" />
          <Image src="/brand/rentife-wordmark.png" alt="Rentife" width={409} height={101} className="h-6 w-auto" />
        </div>
        <div className="rounded-[2rem] bg-white p-7 text-center shadow-soft">
          {!r ? (
            <>
              <XCircle size={48} className="mx-auto text-overdue" weight="fill" aria-hidden />
              <h1 className="mt-3 text-xl font-medium">Receipt not found</h1>
              <p className="mt-1 text-ink-600">Check the code and try again. A genuine Rentife receipt has an 8-character code.</p>
            </>
          ) : (
            <>
              {r.valid ? <CheckCircle size={48} className="mx-auto text-paid" weight="fill" aria-hidden /> : <XCircle size={48} className="mx-auto text-overdue" weight="fill" aria-hidden />}
              <h1 className="mt-3 text-xl font-medium">{r.valid ? "Valid receipt" : "Cancelled receipt"}</h1>
              {!r.valid && <p className="mt-1 text-sm text-overdue">This payment was reversed.</p>}
              <dl className="mt-5 space-y-2 text-left text-sm">
                <div className="flex justify-between gap-3"><dt className="text-ink-600">Receipt</dt><dd className="num font-medium">{r.number}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-ink-600">Amount</dt><dd className="num font-medium">{ksh(r.amount)}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-ink-600">Paid on</dt><dd>{dateKE(r.paid_on)}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-ink-600">Property</dt><dd>{r.property}</dd></div>
              </dl>
            </>
          )}
        </div>
        <p className="mt-6 text-center text-xs text-ink-600">Rentife issues receipts for landlords automatically when rent is paid by M-Pesa.</p>
      </div>
    </main>
  );
}
