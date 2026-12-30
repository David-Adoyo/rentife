import type { Metadata } from "next";
import Link from "next/link";
import { adminDb } from "@/lib/admin/db";
import { requireAdmin } from "@/lib/admin/session";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { ConsoleForm } from "@/components/admin/ConsoleForm";
import { voidReferral } from "../console-actions";

export const metadata: Metadata = { title: "Referrals" };
export const dynamic = "force-dynamic";
const ksh = (c: number) => `KSh ${(Number(c) / 100).toLocaleString("en-KE", { maximumFractionDigits: 0 })}`;
const day = (d: Date | string | null) => (d ? new Date(d).toISOString().slice(0, 10) : "—");
const LABEL: Record<string, string> = { pending: "Signed up", earned: "Free month earned", applied: "Free month used", void: "Voided" };
const pill: Record<string, string> = { pending: "bg-cream-100", earned: "bg-plum-100 text-plum-800", applied: "bg-paid/10 text-paid", void: "bg-overdue/10 text-overdue" };

/** Referral programme (db/034): who referred whom, where each free month stands, and voiding misuse (Terms 8.3). */
export default async function Referrals({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const admin = await requireAdmin();
  const sql = adminDb();
  const { status } = await searchParams;
  const filter = status && status in LABEL ? status : null;
  let voidCols = true;
  try { await sql`select voided_at, void_reason from public.referrals limit 0`; } catch { voidCols = false; }
  const rows = await sql`
    select r.id, r.status, r.created_at, r.earned_at, r.earned_invoice, r.applied_at, r.applied_invoice, r.credit_amount,
      r.referrer_org, ra.name referrer, ra.is_demo referrer_demo, r.referred_org, rb.name referred, rb.created_at referred_created,
      ${voidCols ? sql`r.voided_at, r.void_reason` : sql`null::timestamptz voided_at, null::text void_reason`},
      (select count(*)::int from public.memberships m1 join public.memberships m2 on m2.user_id = m1.user_id
        where m1.org_id = r.referrer_org and m2.org_id = r.referred_org) shared_people,
      coalesce(ra.contact_phone is not null and ra.contact_phone = rb.contact_phone, false) same_phone
    from public.referrals r join public.organisations ra on ra.id = r.referrer_org join public.organisations rb on rb.id = r.referred_org
    ${filter ? sql`where r.status = ${filter}` : sql``}
    order by r.created_at desc limit 500`;
  const [t] = await sql`select count(*)::int total, count(*) filter (where status = 'pending')::int pending, count(*) filter (where status = 'earned')::int earned,
    count(*) filter (where status = 'applied')::int applied, count(*) filter (where status = 'void')::int voided, coalesce(sum(credit_amount) filter (where status = 'applied'), 0)::bigint credited
    from public.referrals`;
  const tops = await sql`select o.id, o.name, count(*)::int n, count(*) filter (where r.status in ('earned', 'applied'))::int paid
    from public.referrals r join public.organisations o on o.id = r.referrer_org group by o.id, o.name order by n desc limit 5`;
  return (
    <>
      <AdminHeader email={admin.email} active="/admin/referrals" />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
        <h1 className="text-4xl font-medium tracking-tight">Referrals</h1>
        <p className="mt-2 max-w-3xl text-sm text-ink-600">A referrer earns one free month when the business they referred pays its first Rentife invoice; it is applied to their next full monthly invoice. Void a referral only for misuse (Terms 8.3), before its free month is used. Every void is written to the audit log.</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {([["Referrals", t.total, null], ["Signed up", t.pending, "pending"], ["Free month earned", t.earned, "earned"], ["Free month used", t.applied, "applied"], ["Voided", t.voided, "void"], ["Credited so far", ksh(Number(t.credited)), null]] as const).map(([l, v, s]) => (
            <Link key={l} href={s ? `/admin/referrals?status=${s}` : "/admin/referrals"} aria-current={(s ?? null) === filter ? "page" : undefined}
              className={`rounded-2xl bg-white p-4 shadow-soft ${(s ?? null) === filter ? "ring-2 ring-plum-800" : ""}`}>
              <p className="text-xs uppercase tracking-wide text-ink-600">{l}</p><p className="num mt-1 text-2xl font-semibold">{v}</p></Link>
          ))}
        </div>
        {!!tops.length && (
          <section className="mt-6 rounded-2xl bg-white p-5 shadow-soft">
            <h2 className="text-lg font-medium">Top referrers</h2>
            <ul className="mt-2 text-sm">{tops.map((x) => <li key={x.id}><Link className="text-plum-800 underline" href={`/admin/orgs/${x.id}`}>{x.name}</Link> · {x.n} referred · {x.paid} paying</li>)}</ul>
          </section>
        )}
        <div className="relative mt-6 overflow-x-auto rounded-2xl bg-white shadow-soft">
          {!rows.length ? <p className="p-6 text-sm text-ink-600">{filter ? "No referrals with this status." : "No referrals yet. They appear here when a business signs up through someone’s referral link."}</p> : (
            <table className="w-full min-w-[1100px] text-sm">
              <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-600">
                {["Referrer", "Referred business", "Signed up", "Status", "Earned", "Free month", "Checks", ""].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-line/70 align-top">
                    <td className="px-4 py-3"><Link className="font-medium text-plum-800 underline" href={`/admin/orgs/${r.referrer_org}`}>{r.referrer}</Link>{r.referrer_demo && <span className="ml-1 text-xs text-ink-600">(demo)</span>}</td>
                    <td className="px-4 py-3"><Link className="text-plum-800 underline" href={`/admin/orgs/${r.referred_org}`}>{r.referred}</Link></td>
                    <td className="num px-4 py-3">{day(r.created_at)}</td>
                    <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${pill[r.status]}`}>{LABEL[r.status]}</span>
                      {r.status === "void" && r.void_reason && <p className="mt-1 text-xs text-ink-600">{day(r.voided_at)}: {r.void_reason}</p>}</td>
                    <td className="px-4 py-3 text-xs">{r.earned_at ? <>{day(r.earned_at)}<br /><span className="num">{r.earned_invoice}</span></> : "—"}</td>
                    <td className="px-4 py-3 text-xs">{r.status === "applied" ? <><span className="num">{r.applied_invoice}</span> · {ksh(Number(r.credit_amount))}<br />{day(r.applied_at)}</> : r.status === "earned" ? "Waiting for next full invoice" : "—"}</td>
                    <td className="px-4 py-3 text-xs">{r.shared_people > 0 || r.same_phone ? <span className="font-semibold text-overdue">{[r.shared_people > 0 && "Shares team members", r.same_phone && "Same phone number"].filter(Boolean).join(" · ")}</span> : <span className="text-ink-600">None</span>}</td>
                    <td className="px-4 py-3">
                      {(r.status === "pending" || r.status === "earned") && (
                        <ConsoleForm action={voidReferral} submit="Void" className="flex flex-wrap items-center gap-2" button="btn btn-outline h-8 min-h-8 px-3 text-xs">
                          <input type="hidden" name="referral_id" value={r.id} />
                          <input name="reason" required minLength={5} placeholder="Reason" aria-label={`Reason for voiding the referral of ${r.referred}`} className="h-8 w-40 rounded-[6px] border border-line px-2 text-xs" />
                        </ConsoleForm>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>
    </>
  );
}
