import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { t } from "@/lib/portal/i18n";
import { portalData } from "@/lib/portal/data";
import { portalTenantId } from "@/lib/portal/session";
import { PortalHeader } from "./Header";
import { portalLang } from "./lang";
import { ackInspection, acceptPlan, giveNotice, payNow, reportProblem, saveDetails, setupAutopay, signOut, ticketFeedback } from "./actions";
import { signed } from "@/lib/storage";

export const metadata: Metadata = { title: "My rent account" };
export const dynamic = "force-dynamic";

const ksh = (c: number) => `KSh ${(Number(c) / 100).toLocaleString("en-KE", { maximumFractionDigits: 0 })}`;
const date = (d: string | Date, lang: string) => new Intl.DateTimeFormat(lang === "sw" ? "sw-KE" : "en-GB", { timeZone: "Africa/Nairobi", day: "numeric", month: "short", year: "numeric" }).format(new Date(d));
const field = "mt-1.5 block h-12 w-full rounded-[8px] border border-line bg-white px-3.5 text-[17px] outline-none focus:border-plum-800 focus:ring-2 focus:ring-pink-500/30";
const card = "rounded-2xl bg-white p-5 shadow-soft";

export default async function Portal({ searchParams }: { searchParams: Promise<{ msg?: string; err?: string }> }) {
  const id = await portalTenantId();
  if (!id) redirect("/p/login");
  const d = await portalData(id);
  if (!d) redirect("/p/login");
  const sp = await searchParams;
  const lang = await portalLang(d.tenant.lang);
  const w = t(lang);
  const ten = d.tenancy;
  const bal = Number(ten?.balance ?? 0);
  const phone0 = (d.tenant.phones as string[])[0]?.replace(/^\+254/, "0") ?? "";
  const till = d.org?.method === "mpesa_till";
  const tomorrow = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  const meterPhotos = await signed("meter-photos", d.meters.map((m) => m.evidence_path));

  return (
    <>
      <PortalHeader lang={lang} org={d.org?.name} property={ten?.property} logo={ten?.logo_path} color={ten?.brand_color} />
      <main className="mx-auto max-w-xl space-y-4 px-4 py-5">
        <p className="text-sm text-ink-600">{lang === "sw" ? "Habari" : "Hello"} {String(d.tenant.full_name).split(" ")[0]}{ten ? ` · ${ten.unit_code} · ${ten.property}` : ""}</p>
        {sp.msg && <p role="status" className="rounded-xl bg-paid/10 px-4 py-3 text-paid">{sp.msg}</p>}
        {sp.err && <p role="alert" className="rounded-xl bg-overdue/10 px-4 py-3 text-overdue">{sp.err}</p>}

        {/* Balance: works without JavaScript */}
        <section aria-labelledby="bal" className="rounded-2xl bg-plum-900 p-5 text-white">
          <h1 id="bal" className="text-sm text-white/75">{bal > 0 ? w.owed : bal < 0 ? w.credit : w.balance}</h1>
          <p className="num mt-1 text-4xl font-semibold">{bal === 0 ? w.nothing : ksh(Math.abs(bal))}</p>
          {d.nextDue && <p className="mt-1 text-sm text-white/80">{w.due}: {date(d.nextDue.due_date, lang)} · {ksh(d.nextDue.outstanding)}</p>}
          {d.org?.shortcode && (
            <div className="mt-4 rounded-xl bg-white/10 p-3 text-sm">
              <p className="text-white/75">{w.orPaybill}</p>
              <p className="mt-1">{till ? w.till : w.paybill} <b className="num text-lg">{d.org.shortcode}</b>{!till && <> · {w.account} <b className="num text-lg">{d.org.method === "bank_paybill" && d.org.bank_account_hint ? d.org.bank_account_hint : ten?.unit_code}</b></>}</p>
            </div>
          )}
        </section>

        {ten && ten.status !== "ended" && (
          <section id="pay" aria-labelledby="payh" className={card}>
            <h2 id="payh" className="text-lg font-medium">{w.payNow}</h2>
            {d.org?.stk_integration ? (
              <form action={payNow} className="mt-3 space-y-3">
                <label className="block text-sm font-medium">{w.payPhone}<input name="phone" type="tel" inputMode="tel" defaultValue={phone0} required className={`${field} num`} /></label>
                <label className="block text-sm font-medium">{w.payAmount}<input name="amount" inputMode="numeric" defaultValue={bal > 0 ? String(bal / 100) : ""} required className={`${field} num`} /></label>
                <p className="text-sm text-ink-600">{w.payHint}</p>
                <button className="btn btn-primary h-12 w-full">{w.payNow}</button>
                {d.stk && <p className="text-xs text-ink-600">{lang === "sw" ? "Ombi la mwisho" : "Last request"}: {d.stk.status}{d.stk.result_desc ? ` · ${d.stk.result_desc}` : ""}</p>}
              </form>
            ) : <p className="mt-2 text-sm text-ink-600">{lang === "sw" ? "Tumia maelezo ya Paybill hapo juu kulipa." : "Use the Paybill details above to pay."}</p>}
          </section>
        )}

        {d.plan && (
          <section id="plan" className={card}>
            <h2 className="text-lg font-medium">{w.plan} · {ksh(d.plan.total)}</h2>
            <ul className="mt-2 text-sm">{(d.plan.instalments as { due_date: string; amount: number }[]).map((i) => <li key={i.due_date} className="num">{date(i.due_date, lang)}: {ksh(i.amount)}</li>)}</ul>
            {d.plan.status === "proposed" ? (
              <form action={acceptPlan} className="mt-3"><input type="hidden" name="plan_id" value={d.plan.id} /><button className="btn btn-primary h-11 w-full">{w.accept}</button></form>
            ) : <p className="mt-2 text-sm text-paid">{lang === "sw" ? "Mpango unaendelea." : "Plan active."}</p>}
          </section>
        )}

        <section aria-labelledby="rh" className={card}>
          <h2 id="rh" className="text-lg font-medium">{w.receipts}</h2>
          {!d.receipts.length ? <p className="mt-2 text-sm text-ink-600">{w.noReceipts}</p> : (
            <ul className="mt-2 divide-y divide-line">
              {d.receipts.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                  <span><span className="num font-medium">{r.number}</span><br /><span className="text-ink-600">{date(r.paid_at, lang)}{r.voided_at ? (lang === "sw" ? " · imefutwa" : " · cancelled") : ""}</span></span>
                  <span className="flex items-center gap-3"><span className="num">{ksh(r.amount)}</span><a className="font-medium text-plum-800 underline" href={`/p/receipt/${r.id}`}>PDF</a></span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {ten && (
          <section className={card}>
            <h2 className="text-lg font-medium">{w.statement}</h2>
            <a className="btn btn-outline mt-3 h-11 w-full" href="/p/statement">{w.download}</a>
            <h2 className="mt-5 text-lg font-medium">{w.letter}</h2>
            <p className="mt-1 text-sm text-ink-600">{w.letterText}</p>
            <a className="btn btn-outline mt-3 h-11 w-full" href="/p/letter">{w.makeLetter}</a>
          </section>
        )}

        {ten && ten.status !== "ended" && (
          <section id="autopay" className={card}>
            <h2 className="text-lg font-medium">{w.autopay}</h2>
            <p className="mt-1 text-sm text-ink-600">{w.autopayText}</p>
            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-medium text-plum-800">{lang === "sw" ? "Weka sasa" : "Set it up"}</summary>
              <form action={setupAutopay} className="mt-3 space-y-3">
                <label className="block text-sm font-medium">{w.payPhone}<input name="phone" type="tel" defaultValue={phone0} required className={`${field} num`} /></label>
                <label className="block text-sm font-medium">{w.payAmount}<input name="amount" inputMode="numeric" defaultValue={String(Number(ten.rent_amount) / 100)} required className={`${field} num`} /></label>
                <label className="block text-sm font-medium">{lang === "sw" ? "Kuanzia" : "Starting"}<input name="start" type="date" min={tomorrow} defaultValue={tomorrow} required className={field} /></label>
                <button className="btn btn-primary h-11 w-full">{lang === "sw" ? "Tuma ombi kwenye simu yangu" : "Send the request to my phone"}</button>
              </form>
            </details>
          </section>
        )}

        {ten && ten.status !== "ended" && (
          <section id="problem" className={card}>
            <h2 className="text-lg font-medium">{w.problem}</h2>
            <form action={reportProblem} className="mt-3 space-y-3">
              <label className="block text-sm font-medium">{w.problemTitle}<input name="title" required maxLength={120} placeholder={lang === "sw" ? "mf. Bomba linavuja jikoni" : "e.g. Kitchen tap leaking"} className={field} /></label>
              <label className="block text-sm font-medium">{w.problemText}<textarea name="text" maxLength={2000} rows={3} className={`${field} h-auto py-2`} /></label>
              <label className="block text-sm font-medium">{w.photo}<input name="photo" type="file" accept="image/*" capture="environment" className="mt-1.5 block w-full max-w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-plum-100 file:px-3 file:py-2" /></label>
              <button className="btn btn-primary h-11 w-full">{w.send}</button>
            </form>
            {!!d.tickets.length && (
              <ul className="mt-3 space-y-2 text-sm text-ink-600">
                {d.tickets.map((k) => (
                  <li key={k.number}>#{k.number} {k.title} · {String(k.status).replace("_", " ")}{k.tenant_confirmed_at ? (lang === "sw" ? " · umethibitisha" : " · you confirmed") : ""}
                    {k.can_feedback && (
                      <span className="mt-1 flex gap-2">
                        <form action={ticketFeedback}><input type="hidden" name="number" value={k.number} /><input type="hidden" name="ok" value="1" /><button className="btn btn-outline h-9 min-h-9">{lang === "sw" ? "Imerekebishwa" : "Fixed"}</button></form>
                        <form action={ticketFeedback}><input type="hidden" name="number" value={k.number} /><input type="hidden" name="ok" value="0" /><button className="btn btn-outline h-9 min-h-9">{lang === "sw" ? "Bado" : "Not fixed"}</button></form>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {!!d.meters.length && (
          <section className={card}>
            <h2 className="text-lg font-medium">{lang === "sw" ? "Vipimo vya maji na umeme" : "Water and power readings"}</h2>
            <ul className="mt-2 space-y-3 text-sm">
              {d.meters.map((m) => (
                <li key={m.id} className="flex gap-3">
                  {m.evidence_path && meterPhotos[m.evidence_path] ? <a href={meterPhotos[m.evidence_path]} target="_blank" rel="noopener" className="shrink-0"><img src={meterPhotos[m.evidence_path]} alt={lang === "sw" ? "Picha ya mita" : "Meter photo"} className="h-16 w-16 rounded-lg object-cover" /></a> : null}
                  <span>{m.description}<br /><b className="num">{ksh(m.amount)}</b></span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {d.inspections.some((i) => !i.tenant_ack_at) && (
          <section id="inspections" className={card}>
            <h2 className="text-lg font-medium">{lang === "sw" ? "Ripoti ya ukaguzi" : "Inspection report"}</h2>
            {d.inspections.filter((i) => !i.tenant_ack_at).map((i) => (
              <form key={i.id} action={ackInspection} className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                <input type="hidden" name="id" value={i.id} />
                <span>{i.kind === "move_in" ? (lang === "sw" ? "Ukaguzi wa kuhamia" : "Move-in inspection") : lang === "sw" ? "Ukaguzi wa kuhama" : "Move-out inspection"} · {date(i.completed_at, lang)}</span>
                <button className="btn btn-outline h-9 min-h-9">{lang === "sw" ? "Nakubali ripoti" : "I agree with the report"}</button>
              </form>
            ))}
          </section>
        )}

        <section className={card}>
          <h2 className="text-lg font-medium">{w.notices}</h2>
          {!d.notices.length ? <p className="mt-2 text-sm text-ink-600">{w.noNotices}</p> : (
            <ul className="mt-2 space-y-3 text-sm">{d.notices.map((n) => <li key={n.id}><b>{n.title}</b> <span className="text-ink-600">· {date(n.scheduled_for, lang)}</span><br />{lang === "sw" && n.body_sw ? n.body_sw : n.body_en}</li>)}</ul>
          )}
        </section>

        <section id="details" className={card}>
          <h2 className="text-lg font-medium">{w.details}</h2>
          <form action={saveDetails} className="mt-3 space-y-3">
            <label className="block text-sm font-medium">{w.language}
              <select name="lang" defaultValue={d.tenant.lang} className={field}><option value="en">English</option><option value="sw">Kiswahili</option></select>
            </label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="sms" defaultChecked={d.tenant.consent_sms} className="h-5 w-5 accent-plum-800" /> {w.sms}</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="whatsapp" defaultChecked={d.tenant.consent_whatsapp} className="h-5 w-5 accent-plum-800" /> {w.whatsapp}</label>
            <label className="block text-sm font-medium">{w.email}<input name="email" type="email" defaultValue={d.tenant.email ?? ""} className={field} /></label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="email_updates" defaultChecked={!d.tenant.email_opt_out_at} className="h-5 w-5 accent-plum-800" /> {w.emailOn}</label>
            <button className="btn btn-outline h-11 w-full">{w.save}</button>
          </form>
        </section>

        {ten && ten.status === "active" && (
          <section id="vacate" className={card}>
            <h2 className="text-lg font-medium">{w.vacate}</h2>
            <p className="mt-1 text-sm text-ink-600">{w.vacateText}</p>
            <form action={giveNotice} className="mt-3 space-y-3">
              <label className="block text-sm font-medium">{w.vacateDate}<input name="date" type="date" min={tomorrow} required className={field} /></label>
              <button className="btn btn-outline h-11 w-full">{w.vacateBtn}</button>
            </form>
          </section>
        )}
        {ten?.status === "notice" && <p className="rounded-xl bg-partial/15 px-4 py-3 text-sm">{lang === "sw" ? "Umetoa notisi ya kuhama tarehe" : "You’ve given notice to move out on"} {date(ten.end_date!, lang)}.</p>}

        <form action={signOut} className="pt-2 text-center"><button className="text-sm text-ink-600 underline">{w.signOut}</button></form>
        <p className="pb-6 text-center text-xs text-ink-600">{w.poweredBy} {d.org?.name} · Rentife</p>
      </main>
    </>
  );
}
