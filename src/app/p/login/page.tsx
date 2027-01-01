import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { t } from "@/lib/portal/i18n";
import { portalTenantId } from "@/lib/portal/session";
import { PortalHeader } from "../Header";
import { portalLang } from "../lang";
import { requestCode, verifyCode } from "../actions";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";
const field = "mt-1.5 block h-12 w-full rounded-[8px] border border-line bg-white px-3.5 text-[17px] outline-none focus:border-plum-800 focus:ring-2 focus:ring-pink-500/30";

export default async function PortalLogin({ searchParams }: { searchParams: Promise<{ step?: string; phone?: string; err?: string }> }) {
  if (await portalTenantId()) redirect("/p");
  const sp = await searchParams;
  const lang = await portalLang();
  const w = t(lang);
  return (
    <>
      <PortalHeader lang={lang} />
      <main className="mx-auto max-w-xl px-4 py-8">
        <h1 className="text-2xl font-medium">{w.signInTitle}</h1>
        <p className="mt-2 text-ink-600">{w.signInText}</p>
        {sp.err && <p role="alert" className="mt-4 rounded-xl bg-overdue/10 px-4 py-3 text-overdue">{sp.err}</p>}
        {sp.step === "code" ? (
          <form action={verifyCode} className="mt-6 space-y-4 rounded-2xl bg-white p-5 shadow-soft">
            <input type="hidden" name="phone" value={sp.phone ?? ""} />
            <p className="text-sm text-ink-600">{lang === "sw" ? <>Kama <b className="num">{sp.phone}</b> ina akaunti ya kodi, tumetuma nambari kwa WhatsApp au barua pepe. Haijafika? Muulize mwenye nyumba akutumie kiungo chako.</> : <>If <b className="num">{sp.phone}</b> has a rent account, we’ve sent a code by WhatsApp or email. Nothing arrived? Ask your landlord for your personal link.</>}</p>
            <label className="block text-sm font-medium">{w.code}<input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required className={`${field} num tracking-[0.4em]`} /></label>
            <button className="btn btn-primary h-12 w-full">{w.verify}</button>
            <a href="/p/login" className="block text-center text-sm text-plum-800 underline">{lang === "sw" ? "Tuma nambari mpya" : "Send a new code"}</a>
          </form>
        ) : (
          <form action={requestCode} className="mt-6 space-y-4 rounded-2xl bg-white p-5 shadow-soft">
            <label className="block text-sm font-medium">{w.phone}<input name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0712 345 678" required className={`${field} num`} /></label>
            <button className="btn btn-primary h-12 w-full">{w.sendCode}</button>
          </form>
        )}
        <p className="mt-8 text-center text-xs text-ink-600">Rentife · {lang === "sw" ? "Kodi inalipwa moja kwa moja kwa M-Pesa ya mwenye nyumba." : "Rent is paid straight to your landlord’s M-Pesa."}</p>
      </main>
    </>
  );
}
