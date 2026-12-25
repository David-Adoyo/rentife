import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { appContext } from "@/lib/app/context";
import { ActionForm } from "@/components/app/ActionForm";
import { Card, PageHeader } from "@/components/app/ui";
import { dateKE, ksh } from "@/lib/money";
import { isVersion, PRICING, quote, schedule, tierLabel, type PricingVersion } from "@/core/pricing";
import { paystackEnabled } from "@/lib/paystack";
import { payByCard, setSupportAccess } from "../../subscription-actions";

export const metadata: Metadata = { title: "Your Rentife plan" };
const LABEL: Record<string, string> = { free: "Free until your first matched payment", trial: "Free trial", active: "Active", past_due: "Payment overdue", read_only: "Read-only (unpaid)" };

export default async function Subscription({ searchParams }: { searchParams: Promise<{ err?: string; paid?: string }> }) {
  const { supabase, org, role } = await appContext();
  if (role !== "owner" && role !== "accountant") redirect("/app");
  const sp = await searchParams;
  const [{ data: sub }, { data: invoices }, { count }, { data: paybill }, { data: o }] = await Promise.all([
    supabase.from("subscriptions").select("status, trial_ends_on, first_match_at").eq("org_id", org.id).single(),
    supabase.from("rentife_invoices").select("id, number, period, plan, units, amount, issued_on, due_date, status, paid_at, method, reference").eq("org_id", org.id).order("issued_on", { ascending: false }),
    supabase.from("unit_board").select("id", { count: "exact", head: true }).eq("org_id", org.id).in("status", ["occupied", "notice"]),
    supabase.from("platform_settings").select("value").eq("key", "rentife_paybill").maybeSingle(),
    supabase.from("organisations").select("support_access_until").eq("id", org.id).single(),
  ]);
  // Pricing (db/031), read separately so the page still works before that migration.
  const [{ data: pr }, { data: change }, { data: vat }, { data: extra }] = await Promise.all([
    supabase.from("subscriptions").select("pricing_version, custom_unit_price").eq("org_id", org.id).maybeSingle(),
    supabase.from("pricing_changes").select("to_version, to_custom_unit_price, effective_period").eq("org_id", org.id).eq("status", "scheduled").maybeSingle(),
    supabase.from("platform_settings").select("value").eq("key", "vat_registered").maybeSingle(),
    supabase.from("rentife_invoices").select("id, pricing_version, subtotal, vat_amount, prorated_days, period_days").eq("org_id", org.id),
  ]);
  const version: PricingVersion = isVersion(pr?.pricing_version) ? pr.pricing_version : "v1";
  const units = count ?? 0;
  const q = quote(units, version, pr?.custom_unit_price != null ? Number(pr.custom_unit_price) / 100 : null);
  const next = change && isVersion(change.to_version) ? quote(units, change.to_version, change.to_custom_unit_price != null ? Number(change.to_custom_unit_price) / 100 : null) : null;
  const vatOn = vat?.value === true;
  const detail = new Map((extra ?? []).map((x) => [x.id, x]));
  const month = (p: string) => new Date(`${p}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const open = (invoices ?? []).filter((i) => i.status === "open");
  const pb = paybill?.value as string | null;
  return (
    <div className="space-y-8">
      <PageHeader eyebrow={org.name} title="Your Rentife plan" />
      {sp.err && <p role="alert" className="rounded-xl bg-overdue/10 px-4 py-3 text-overdue">{sp.err}</p>}
      {sp.paid && <p role="status" className="rounded-xl bg-paid/10 px-4 py-3 text-paid">Thank you. Your payment is being confirmed; this page updates within a minute.</p>}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><p className="text-sm text-ink-600">Status</p><p className={`mt-1 text-xl font-semibold ${sub?.status === "read_only" || sub?.status === "past_due" ? "text-overdue" : ""}`}>{LABEL[sub?.status ?? "free"]}</p>
          {sub?.status === "trial" && sub.trial_ends_on && <p className="text-sm text-ink-600">Ends {dateKE(sub.trial_ends_on)}</p>}</Card>
        <Card><p className="text-sm text-ink-600">Your pricing for {units} occupied {units === 1 ? "unit" : "units"}</p>
          <p className="mt-1 text-xl font-semibold">{q.custom ? "Custom rate" : version === "v1" ? `${q.tier.label} (legacy)` : q.tier.label}</p>
          <p className="text-sm text-ink-600">{q.rate == null ? "Custom quotation: Rentife will agree a rate with you." : `KSh ${q.rate} per occupied unit, minimum KSh ${q.minimum.toLocaleString("en-KE")} a month. Vacant units are free.`}</p></Card>
        <Card><p className="text-sm text-ink-600">Monthly at today’s units</p><p className="num mt-1 text-2xl font-semibold">{q.monthly == null ? "To be quoted" : ksh(Math.round(q.monthly * 100))}</p>
          <p className="text-sm text-ink-600">{vatOn ? `plus ${Math.round(PRICING.vatRate * 100)}% VAT` : "excluding VAT"}</p></Card>
      </div>
      {version === "v1" && !change && <p className="rounded-2xl bg-cream-100 px-5 py-4 text-sm">You joined before our December 2026 price update, so you keep your original pricing ({schedule("v1").name.toLowerCase()}). It won’t change without notice from us in writing first.</p>}
      {change && next && (
        <p role="status" className="rounded-2xl bg-plum-100 px-5 py-4 text-sm text-plum-800">
          <b>Your pricing changes from {month(change.effective_period)}.</b> From the invoice for that month you’ll pay {next.rate == null ? "a quoted rate" : `KSh ${next.rate} per occupied unit`}{next.monthly != null ? ` (minimum KSh ${next.minimum.toLocaleString("en-KE")})` : ""}.
          At today’s {units} occupied units that’s {next.monthly == null ? "to be quoted" : ksh(Math.round(next.monthly * 100))} a month, instead of {q.monthly == null ? "a quoted rate" : ksh(Math.round(q.monthly * 100))}. Questions? Contact Rentife support.
        </p>
      )}
      {sub?.status === "read_only" && <p className="rounded-2xl bg-overdue/10 px-5 py-4 text-sm text-overdue">Your account is read-only: you can see everything but not change it. Tenant payments, matching, receipts and the tenant portal keep working. Pay the invoice below to restore it at once.</p>}
      <Card>
        <h2 className="text-lg font-medium">Invoices</h2>
        {!invoices?.length ? <p className="mt-2 text-ink-600">{sub?.status === "free" ? "Rentife is free until the first tenant payment is matched automatically. Then you get a free trial." : "Your first invoice comes when the trial ends. It covers only the rest of that month; after that, one invoice on the 1st of each month."}</p> : (
          <ul className="mt-3 divide-y divide-line text-sm">
            {invoices.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span><span className="num font-medium">{i.number}</span> · {i.period} · {i.units} units · {tierLabel(i.plan, detail.get(i.id)?.pricing_version)}
                  {detail.get(i.id)?.prorated_days ? <> · {detail.get(i.id)!.prorated_days} of {detail.get(i.id)!.period_days} days</> : null}
                  {Number(detail.get(i.id)?.vat_amount ?? 0) > 0 ? <> · incl. VAT {ksh(Number(detail.get(i.id)!.vat_amount))}</> : null}<br />
                  <span className="text-ink-600">{i.status === "paid" ? `Paid ${i.paid_at ? dateKE(i.paid_at) : ""} ${i.reference ? `· ${i.reference}` : ""}` : `Due ${dateKE(i.due_date)}`}</span></span>
                <span className="flex items-center gap-3">
                  <span className="num font-semibold">{ksh(i.amount)}</span>
                  {i.status === "open" && paystackEnabled() && <form action={payByCard}><input type="hidden" name="invoice_id" value={i.id} /><button className="btn btn-primary h-9 min-h-9">Pay by card</button></form>}
                </span>
              </li>
            ))}
          </ul>
        )}
        {!!open.length && (
          <p className="mt-4 rounded-xl bg-cream-100 p-3 text-sm">{pb ? <>Pay by M-Pesa: Paybill <b className="num">{pb}</b>, account <b className="num">{open[0].number}</b>.</> : "M-Pesa payment details for Rentife are coming soon. Contact Rentife support to pay."}{paystackEnabled() ? "" : " Card payments are not switched on yet."}</p>
        )}
      </Card>
      <Card>
        <h2 className="text-lg font-medium">How billing works</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-600">
          <li>You pay only for occupied units (including tenants on notice), counted across all your properties on the day each invoice is issued. Vacant units are free.</li>
          <li>One invoice on the 1st of each month, for that month. Units let or vacated during a month show on the next invoice; there are no mid-month charges or refunds.</li>
          {schedule(version).prorateFirstInvoice && <li>Your first invoice after the trial covers only the days left in that month.</li>}
          <li>Your rate follows your portfolio size each month, so moving into a bigger band lowers your rate automatically.</li>
          <li>If an invoice stays unpaid, your account becomes read-only after the grace period. Tenant payments, matching and receipts keep working, and paying restores it at once.</li>
        </ul>
      </Card>
      {role === "owner" && (
        <Card>
          <h2 className="text-lg font-medium">Support access</h2>
          <p className="mt-1 text-sm text-ink-600">Let Rentife support view (not change) your account for a limited time, to help with a problem. Every view is logged.</p>
          <p className="mt-2 text-sm">{o?.support_access_until && new Date(o.support_access_until) > new Date() ? `On until ${new Date(o.support_access_until).toLocaleString("en-GB", { timeZone: "Africa/Nairobi" })}.` : "Off."}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <ActionForm action={setSupportAccess} submit="Allow for 24 hours" submitClass="btn btn-outline h-9 min-h-9"><input type="hidden" name="hours" value="24" /></ActionForm>
            <ActionForm action={setSupportAccess} submit="Turn off" submitClass="btn btn-outline h-9 min-h-9"><input type="hidden" name="hours" value="0" /></ActionForm>
          </div>
        </Card>
      )}
    </div>
  );
}
