"use client";
import { useActionState, useState } from "react";
import { issueInvoice, type ConsoleState } from "@/app/admin/console-actions";
import { invoiceAmounts, PRICING, quote, schedule, type PricingVersion } from "@/core/pricing";

const input = "h-10 rounded-[6px] border border-line bg-white px-2 text-sm";
const money = (cents: number) => `KSh ${(cents / 100).toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;

/**
 * Staff invoice form: enter the units to bill and the month; the amount is worked out as you type, with the same
 * pricing the monthly job uses (src/core/pricing.ts), then "Send invoice" issues it and emails the owners.
 */
export function InvoiceForm({ orgId, version: orgVersion, customCents, vatRegistered, vatRate, defaultUnits, defaultPeriod }: {
  orgId: string; version: PricingVersion; customCents: number | null; vatRegistered: boolean; vatRate: number; defaultUnits: number; defaultPeriod: string;
}) {
  const [state, act, pending] = useActionState<ConsoleState, FormData>(issueInvoice, undefined);
  const [units, setUnits] = useState(String(defaultUnits || ""));
  // New invoices use the current standard rates unless staff choose otherwise.
  const [version, setVersion] = useState<PricingVersion>(PRICING.current);
  const n = Math.floor(Number(units) || 0);
  const q = quote(n, version, customCents != null ? customCents / 100 : null);
  const amt = q.monthly != null && n > 0 ? invoiceAmounts(q.monthly, { vatRegistered, vatRate }) : null;
  return (
    <form action={act} className="grid gap-4 text-sm">
      <input type="hidden" name="org_id" value={orgId} />
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1">Units to bill<input name="units" inputMode="numeric" required value={units} onChange={(e) => setUnits(e.target.value.replace(/\D/g, ""))} className={input} /></label>
        <label className="grid gap-1">Month<input name="period" type="month" required defaultValue={defaultPeriod} className={input} /></label>
        <label className="grid gap-1">Pricing
          <select name="version" value={version} onChange={(e) => setVersion(e.target.value as PricingVersion)} className={input}>
            {(Object.keys(PRICING.schedules) as PricingVersion[]).sort((a, b) => (a === PRICING.current ? -1 : b === PRICING.current ? 1 : 0)).map((v) => (
              <option key={v} value={v}>{schedule(v).name}{v === PRICING.current ? " (current rates)" : ""}{v === orgVersion ? " · this organisation’s plan" : ""}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="rounded-xl bg-cream-100 p-4" aria-live="polite">
        {n < 1 ? <p className="text-ink-600">Enter the number of units to see the amount.</p>
          : q.needsQuote ? <p className="text-overdue">{q.tier.label}: needs an agreed custom rate first (schedule one under Pricing).</p>
          : amt && (
            <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-[auto_1fr]">
              <dt className="text-ink-600">Band and rate</dt><dd className="num">{q.tier.label} · KSh {q.rate} per unit</dd>
              <dt className="text-ink-600">{n} × KSh {q.rate}</dt><dd className="num">KSh {(q.byUnits ?? 0).toLocaleString("en-KE")}{q.minimumApplied ? ` → minimum KSh ${q.minimum.toLocaleString("en-KE")} applies` : ""}</dd>
              <dt className="text-ink-600">Subtotal</dt><dd className="num">{money(amt.subtotal)}</dd>
              <dt className="text-ink-600">VAT</dt><dd className="num">{vatRegistered ? `${money(amt.vat)} (${Math.round(vatRate * 100)}%)` : "Not charged (Rentife isn’t VAT-registered)"}</dd>
              <dt className="font-semibold">Invoice total</dt><dd className="num text-lg font-semibold">{money(amt.total)}</dd>
            </dl>
          )}
        <p className="mt-2 text-xs text-ink-600">{q.custom ? "Uses this organisation’s agreed custom rate. " : ""}An earned referral free month is applied automatically when the invoice is issued.</p>
      </div>
      <label className="flex items-start gap-2"><input type="checkbox" name="confirm" value="yes" required className="mt-0.5 accent-plum-800" /> Issue this invoice and email it to the organisation’s owners.</label>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending || !amt} className="btn btn-primary h-10 min-h-10 disabled:opacity-60">{pending ? "Sending…" : amt ? `Send invoice · ${money(amt.total)}` : "Send invoice"}</button>
        {state?.error && <span role="alert" className="text-overdue">{state.error}</span>}
        {state?.ok && <span role="status" className="text-paid">{state.ok}</span>}
      </div>
    </form>
  );
}
