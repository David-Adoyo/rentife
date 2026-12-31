import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminDb, audit } from "@/lib/admin/db";
import { requireAdmin } from "@/lib/admin/session";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { ConsoleForm } from "@/components/admin/ConsoleForm";
import { cancelPricingChange, schedulePricingChange, subscriptionAction } from "../../console-actions";
import { InvoiceForm } from "@/components/admin/InvoiceForm";
import { earliestEffectivePeriod, isVersion, nextPeriod, PRICING, quote, schedule, tierLabel, type PricingVersion } from "@/core/pricing";

export const metadata: Metadata = { title: "Organisation" };
export const dynamic = "force-dynamic";
const ksh = (c: number) => `KSh ${(Number(c) / 100).toLocaleString("en-KE", { maximumFractionDigits: 0 })}`;
const input = "h-9 rounded-[6px] border border-line bg-white px-2 text-sm";

export default async function OrgDetail({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const sql = adminDb();
  const [o] = await sql`select o.*, s.status, s.trial_ends_on, s.first_match_at, s.read_only_since from public.organisations o left join public.subscriptions s on s.org_id = o.id where o.id = ${id}`;
  if (!o) notFound();
  const invoices = await sql`select id, number, period, plan, units, amount, due_date, status, paid_at, method, reference from public.rentife_invoices where org_id = ${id} order by issued_on desc`;
  // Pricing (db/031). Read separately so the page still works on a database without that migration.
  type Pricing = { version: PricingVersion; custom: number | null; note: string | null; units: number; lastInvoiced: string | null;
    changes: { id: string; status: string; from_version: string; to_version: string; to_custom_unit_price: number | null; from_monthly: number | null; to_monthly: number | null; effective_period: string; reason: string; created_at: Date; applied_invoice: string | null }[] };
  let pricing: Pricing | null = null;
  try {
    const [p] = await sql`select pricing_version, custom_unit_price, custom_note, last_invoiced_period,
      (select count(*)::int from public.units u where u.org_id = ${id} and u.status in ('occupied', 'notice') and u.archived_at is null) units
      from public.subscriptions where org_id = ${id}`;
    const changes = await sql`select id, status, from_version, to_version, to_custom_unit_price, from_monthly, to_monthly, effective_period, reason, created_at, applied_invoice
      from public.pricing_changes where org_id = ${id} order by created_at desc`;
    if (p) pricing = { version: isVersion(p.pricing_version) ? p.pricing_version : "v1", custom: p.custom_unit_price == null ? null : Number(p.custom_unit_price), note: p.custom_note,
      units: Number(p.units), lastInvoiced: p.last_invoiced_period, changes: changes as unknown as Pricing["changes"] };
  } catch { pricing = null; }
  // Referrals (db/034): this organisation's code, who referred it, and whom it referred.
  let refs: { code: string | null; by: { id: string; name: string; status: string } | null; made: { id: string; name: string; status: string; applied_invoice: string | null }[] } | null = null;
  try {
    const [by] = await sql`select o.id, o.name, r.status from public.referrals r join public.organisations o on o.id = r.referrer_org where r.referred_org = ${id}`;
    const made = await sql`select o.id, o.name, r.status, r.applied_invoice from public.referrals r join public.organisations o on o.id = r.referred_org where r.referrer_org = ${id} order by r.created_at desc`;
    refs = { code: o.referral_code ?? null, by: (by as unknown as { id: string; name: string; status: string }) ?? null, made: made as unknown as { id: string; name: string; status: string; applied_invoice: string | null }[] };
  } catch { refs = null; }
  const vat = Object.fromEntries((await sql`select key, value from public.platform_settings where key in ('vat_registered', 'vat_rate')`).map((r) => [r.key, r.value]));
  const thisMonth = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" }).slice(0, 7);
  const team = await sql`select m.role, p.full_name, p.email from public.memberships m left join public.profiles p on p.user_id = m.user_id where m.org_id = ${id} order by m.role`;
  // Support view: only while the owner has granted access; every view is logged.
  const support = o.support_access_until && new Date(o.support_access_until) > new Date();
  type View = { properties: number; tenancies: number; payments: { provider_ref: string; amount: number; match_status: string; paid_at: Date }[] };
  let view: View | null = null;
  if (support) {
    const [c] = await sql`select (select count(*) from public.properties where org_id = ${id})::int properties, (select count(*) from public.tenancies where org_id = ${id} and status <> 'ended')::int tenancies`;
    const payments = await sql`select provider_ref, amount, match_status, paid_at from public.payments where org_id = ${id} order by paid_at desc limit 10`;
    view = { properties: Number(c.properties), tenancies: Number(c.tenancies), payments: payments as unknown as View["payments"] };
    await audit(admin.id, "support_view", "organisation", id, { until: o.support_access_until });
  }
  return (
    <>
      <AdminHeader email={admin.email} active="/admin/orgs" />
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-8">
        <Link href="/admin/orgs" className="text-sm text-ink-600">‹ Organisations</Link>
        <h1 className="text-3xl font-medium tracking-tight">{o.name}</h1>
        <section className="rounded-2xl bg-white p-5 shadow-soft">
          <h2 className="text-lg font-medium">Subscription: {o.status}</h2>
          <p className="text-sm text-ink-600">{o.first_match_at ? `First matched payment ${new Date(o.first_match_at).toDateString()}. ` : "No matched payment yet (free). "}{o.trial_ends_on ? `Trial ends ${String(o.trial_ends_on).slice(0, 10)}. ` : ""}{o.read_only_since ? `Read-only since ${new Date(o.read_only_since).toDateString()}.` : ""}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <ConsoleForm action={subscriptionAction} submit="Extend trial"><input type="hidden" name="org_id" value={id} /><input type="hidden" name="what" value="extend_trial" />
              <input name="days" defaultValue="14" aria-label="Days" className={`${input} w-16`} /></ConsoleForm>
            {["past_due", "read_only"].includes(o.status) && <ConsoleForm action={subscriptionAction} submit="Restore (active)"><input type="hidden" name="org_id" value={id} /><input type="hidden" name="what" value="restore" /></ConsoleForm>}
          </div>
          <ul className="mt-4 divide-y divide-line text-sm">
            {invoices.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="num">{i.number} · {i.period} · {tierLabel(i.plan)} · {i.units} units · {ksh(i.amount)} · {i.status === "paid" ? `paid (${i.method}${i.reference ? ` ${i.reference}` : ""})` : `due ${String(i.due_date).slice(0, 10)}`}</span>
                {i.status === "open" && <ConsoleForm action={subscriptionAction} submit="Mark paid"><input type="hidden" name="org_id" value={id} /><input type="hidden" name="what" value="invoice_paid" />
                  <input type="hidden" name="invoice_id" value={i.id} /><input name="reference" required placeholder="Reference" aria-label="Payment reference" className={`${input} w-36`} /></ConsoleForm>}
              </li>
            ))}
            {!invoices.length && <li className="py-2 text-ink-600">No invoices yet.</li>}
          </ul>
        </section>
        {pricing && (
          <section id="invoice" className="scroll-mt-6 rounded-2xl bg-white p-5 shadow-soft">
            <h2 className="text-lg font-medium">Issue an invoice</h2>
            <p className="mt-1 text-sm text-ink-600">Enter the units to bill. The amount is worked out with this organisation’s pricing. One invoice per month: the automatic invoice then skips that month. Occupied units today: <b className="num">{pricing.units}</b>.</p>
            <div className="mt-4">
              <InvoiceForm orgId={id} version={pricing.version} customCents={pricing.custom} vatRegistered={vat.vat_registered === true}
                vatRate={Number(vat.vat_rate ?? PRICING.vatRate)} defaultUnits={pricing.units}
                defaultPeriod={pricing.lastInvoiced && pricing.lastInvoiced >= thisMonth ? nextPeriod(pricing.lastInvoiced) : thisMonth} />
            </div>
          </section>
        )}
        <section className="rounded-2xl bg-white p-5 shadow-soft">
          <h2 className="text-lg font-medium">Pricing</h2>
          {!pricing ? <p className="mt-1 text-sm text-ink-600">Pricing details need database migration 031 (pricing v2).</p> : (() => {
            const now = quote(pricing.units, pricing.version, pricing.custom != null ? pricing.custom / 100 : null);
            const std = quote(pricing.units, PRICING.current);
            const scheduled = pricing.changes.find((c) => c.status === "scheduled");
            const earliest = earliestEffectivePeriod(new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" }), pricing.lastInvoiced, !now.needsQuote);
            const money = (k: number | null) => (k == null ? "custom quote needed" : `KSh ${k.toLocaleString("en-KE", { maximumFractionDigits: 2 })}`);
            return (
              <div className="mt-3 space-y-4 text-sm">
                <dl className="grid gap-3 sm:grid-cols-4">
                  <div><dt className="text-ink-600">Occupied units</dt><dd className="num text-lg font-semibold">{pricing.units}</dd></div>
                  <div><dt className="text-ink-600">Pricing</dt><dd className="font-semibold">{schedule(pricing.version).name}{pricing.version !== PRICING.current && " (grandfathered)"}{now.custom && " · custom rate"}</dd></div>
                  <div><dt className="text-ink-600">Band and rate</dt><dd className="font-semibold">{now.tier.label} · {now.rate == null ? "quote needed" : `KSh ${now.rate}/unit`}</dd></div>
                  <div><dt className="text-ink-600">Monthly today (ex VAT)</dt><dd className={`num text-lg font-semibold ${now.needsQuote ? "text-overdue" : ""}`}>{money(now.monthly)}</dd></div>
                </dl>
                {pricing.version !== PRICING.current && <p className="rounded-xl bg-cream-100 p-3">On {schedule(PRICING.current).name.toLowerCase()} this would be <b className="num">{money(std.monthly)}</b> a month ({std.tier.label}). Nothing changes unless you schedule it below.</p>}
                {now.needsQuote && <p className="rounded-xl bg-overdue/10 p-3 text-overdue">200+ occupied units: no invoice is issued until a custom rate is agreed and scheduled below.</p>}
                {scheduled ? (
                  <div className="rounded-xl border border-plum-200 bg-plum-50 p-3">
                    <p><b>Scheduled from {scheduled.effective_period}:</b> {schedule(isVersion(scheduled.to_version) ? scheduled.to_version : "v1").name}{scheduled.to_custom_unit_price ? ` at a custom KSh ${Number(scheduled.to_custom_unit_price) / 100}/unit` : ""} · {money(scheduled.from_monthly == null ? null : Number(scheduled.from_monthly) / 100)} → {money(scheduled.to_monthly == null ? null : Number(scheduled.to_monthly) / 100)} at the units when scheduled.</p>
                    <p className="text-ink-600">Reason: {scheduled.reason}</p>
                    <ConsoleForm action={cancelPricingChange} submit="Cancel this change" className="mt-2 flex flex-wrap items-center gap-2"><input type="hidden" name="org_id" value={id} /><input type="hidden" name="change_id" value={scheduled.id} /></ConsoleForm>
                  </div>
                ) : (
                  <details className="rounded-xl border border-line p-3">
                    <summary className="cursor-pointer font-medium text-plum-800">Schedule a pricing change</summary>
                    <p className="mt-2 text-ink-600">Takes effect with the first invoice for the month you choose. The customer sees it on their Plan page straight away. Never reprices an invoice already issued.</p>
                    <ConsoleForm action={schedulePricingChange} submit="Schedule change" className="mt-3 grid gap-3 sm:grid-cols-2" button="btn btn-primary h-10 min-h-10 sm:col-span-2 sm:w-fit">
                      <input type="hidden" name="org_id" value={id} />
                      <label className="grid gap-1">Move to<select name="to_version" defaultValue={PRICING.current} className={input}>{(["v2", "v1"] as const).map((v) => <option key={v} value={v}>{schedule(v).name}</option>)}</select></label>
                      <label className="grid gap-1">Effective month (earliest {earliest}: 30 days’ notice)<input name="effective_period" type="month" min={earliest} defaultValue={earliest} required className={input} /></label>
                      <label className="grid gap-1">Custom rate, KSh per occupied unit (optional; needed for 200+ on standard)<input name="custom_rate" inputMode="decimal" placeholder="e.g. 90" className={input} /></label>
                      <label className="grid gap-1">Reason<input name="reason" required minLength={5} placeholder="e.g. Agreed by email on 3 Jan" className={input} /></label>
                      <label className="flex items-start gap-2 sm:col-span-2"><input type="checkbox" name="customer_notified" value="yes" required className="mt-0.5 accent-plum-800" /> The customer has been told about this change in writing.</label>
                    </ConsoleForm>
                  </details>
                )}
                <div>
                  <h3 className="font-medium">Pricing history</h3>
                  {!pricing.changes.length ? <p className="text-ink-600">No changes. {pricing.version === "v1" ? "Grandfathered on legacy pricing since pricing v2 launched." : ""}</p> : (
                    <ul className="mt-1 divide-y divide-line">{pricing.changes.map((c) => (
                      <li key={c.id} className="py-2"><span className="font-medium">{c.status}</span> · {c.from_version} → {c.to_version}{c.to_custom_unit_price ? ` (KSh ${Number(c.to_custom_unit_price) / 100}/unit)` : ""} · from {c.effective_period} · scheduled {new Date(c.created_at).toDateString()}{c.applied_invoice ? ` · first invoice ${c.applied_invoice}` : ""}<br /><span className="text-ink-600">{c.reason}</span></li>
                    ))}</ul>
                  )}
                </div>
              </div>
            );
          })()}
        </section>
        {refs && (
          <section className="rounded-2xl bg-white p-5 shadow-soft">
            <h2 className="text-lg font-medium">Referrals</h2>
            <p className="mt-1 text-sm">Code <span className="num font-medium">{refs.code ?? "—"}</span>{refs.by ? <> · referred by <Link className="text-plum-800 underline" href={`/admin/orgs/${refs.by.id}`}>{refs.by.name}</Link> ({({ pending: "signed up", earned: "free month earned", applied: "free month used", void: "voided" } as Record<string, string>)[refs.by.status]})</> : " · not referred"}</p>
            {refs.made.length ? <ul className="mt-2 text-sm">{refs.made.map((m) => <li key={m.id}><Link className="text-plum-800 underline" href={`/admin/orgs/${m.id}`}>{m.name}</Link> · {({ pending: "signed up", earned: "free month earned", applied: "free month used", void: "voided" } as Record<string, string>)[m.status]}{m.applied_invoice ? ` (${m.applied_invoice})` : ""}</li>)}</ul> : <p className="mt-1 text-sm text-ink-600">Has not referred anyone.</p>}
            <Link href="/admin/referrals" className="mt-2 inline-block text-sm text-plum-800 underline">All referrals</Link>
          </section>
        )}
        <section className="rounded-2xl bg-white p-5 shadow-soft">
          <h2 className="text-lg font-medium">Team</h2>
          <ul className="mt-2 text-sm">{team.map((m, k) => <li key={k}>{m.full_name ?? "—"} · {m.role} · {m.email ?? ""}</li>)}</ul>
        </section>
        <section className="rounded-2xl bg-white p-5 shadow-soft">
          <h2 className="text-lg font-medium">Support view</h2>
          {!view ? <p className="text-sm text-ink-600">Not available: the owner hasn’t allowed support access (Plan page in their app). Access is time-limited and every view is logged.</p> : (
            <div className="text-sm">
              <p className="text-ink-600">Allowed until {new Date(o.support_access_until).toLocaleString("en-GB", { timeZone: "Africa/Nairobi" })}. This view was logged.</p>
              <p className="mt-2">{view.properties} properties · {view.tenancies} current tenancies</p>
              <ul className="mt-2 text-ink-600">{view.payments.map((p) => <li key={p.provider_ref} className="num">{new Date(p.paid_at).toDateString()} · {p.provider_ref} · {ksh(p.amount)} · {p.match_status}</li>)}</ul>
            </div>
          )}
        </section>
      </main>
    </>
  );
}
