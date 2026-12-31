/**
 * Rentife's own subscription pricing: the single source used by the website, the pricing calculator,
 * the in-app plan page, the admin console and the monthly invoice job. Pure and deterministic.
 *
 * Every organisation is on a pricing version (subscriptions.pricing_version):
 *   v1  Legacy (Nov 2026): Starter / Growth / Agency at KSh 80 / 60 / 40, each with its own minimum.
 *       Kept unchanged for organisations that existed before v2, until an admin schedules a change.
 *   v2  Standard (Dec 2026): one rate for the whole portfolio, set by its size band:
 *       1–49 KSh 120, 50–99 KSh 105, 100–199 KSh 90, 200+ custom quote. Minimum KSh 1,200 a month.
 *
 * Monthly fee = max(occupied units × the band's rate, minimum). The band's rate applies to every unit,
 * not progressively, so the fee drops when a portfolio crosses into the next band (49 units cost more than 50).
 * Vacant units are free; 0 occupied units cost nothing. Amounts here are whole KES, excluding VAT.
 */
export type PricingVersion = "v1" | "v2";

export type Tier = {
  id: string;
  label: string;
  minUnits: number;
  maxUnits: number | null;
  /** KES per occupied unit per month; null means a custom quote is needed. */
  rate: number | null;
  /** KES per month. */
  minimum: number;
};

export type Schedule = {
  version: PricingVersion;
  name: string;
  /** Whether the first invoice after the trial is charged by the day for the rest of that month. */
  prorateFirstInvoice: boolean;
  tiers: Tier[];
};

export const PRICING = {
  /** The version new organisations start on (the database default must match: see db/031_pricing_v2.sql). */
  current: "v2" as PricingVersion,
  /** Free trial after the first automatically matched payment (platform setting trial_days; keep the two equal). */
  trialDays: 30,
  /** Kenya's standard VAT rate. Added to invoices only while Rentife is VAT-registered (platform setting vat_registered). */
  vatRate: 0.16,
  schedules: {
    v1: {
      version: "v1",
      name: "Legacy pricing",
      prorateFirstInvoice: false,
      tiers: [
        { id: "starter", label: "Starter", minUnits: 1, maxUnits: 30, rate: 80, minimum: 800 },
        { id: "growth", label: "Growth", minUnits: 31, maxUnits: 100, rate: 60, minimum: 2400 },
        { id: "agency", label: "Agency", minUnits: 101, maxUnits: null, rate: 40, minimum: 6000 },
      ],
    },
    v2: {
      version: "v2",
      name: "Standard pricing",
      prorateFirstInvoice: true,
      tiers: [
        { id: "units_1_49", label: "1–49 units", minUnits: 1, maxUnits: 49, rate: 120, minimum: 1200 },
        { id: "units_50_99", label: "50–99 units", minUnits: 50, maxUnits: 99, rate: 105, minimum: 1200 },
        { id: "units_100_199", label: "100–199 units", minUnits: 100, maxUnits: 199, rate: 90, minimum: 1200 },
        { id: "units_200_plus", label: "200+ units", minUnits: 200, maxUnits: null, rate: null, minimum: 1200 },
      ],
    },
  } satisfies Record<PricingVersion, Schedule>,
};

export const isVersion = (v: unknown): v is PricingVersion => v === "v1" || v === "v2";
export const schedule = (v: PricingVersion = PRICING.current): Schedule => PRICING.schedules[v];

/** The band a portfolio of this many occupied units falls in. */
export function tierFor(units: number, v: PricingVersion = PRICING.current): Tier {
  const tiers = schedule(v).tiers;
  return tiers.find((t) => t.maxUnits === null || units <= t.maxUnits) ?? tiers[tiers.length - 1];
}

/** A tier's label from its id in any version (invoices store the id), falling back to the id itself. */
export function tierLabel(id: string, v?: string | null): string {
  const pool = isVersion(v) ? [schedule(v)] : Object.values(PRICING.schedules);
  for (const s of pool) { const t = s.tiers.find((x) => x.id === id); if (t) return t.label; }
  return id;
}

export type Quote = {
  version: PricingVersion;
  units: number;
  tier: Tier;
  /** KES per occupied unit actually charged (an agreed custom rate wins). Null while a quote is needed. */
  rate: number | null;
  /** True when an agreed custom rate is used. */
  custom: boolean;
  /** True when the portfolio needs a custom quote and none is agreed: no fee can be worked out. */
  needsQuote: boolean;
  /** units × rate, KES. */
  byUnits: number | null;
  minimum: number;
  minimumApplied: boolean;
  /** Monthly fee, KES, excluding VAT. Null while a quote is needed. */
  monthly: number | null;
  /** monthly ÷ units, KES (2 dp). */
  effectivePerUnit: number | null;
};

/**
 * The monthly fee for a number of occupied units.
 * @param customRate an agreed custom rate in KES per occupied unit (subscriptions.custom_unit_price ÷ 100), if any.
 */
export function quote(units: number, v: PricingVersion = PRICING.current, customRate: number | null = null): Quote {
  const n = Math.max(0, Math.floor(Number(units) || 0));
  const tier = tierFor(Math.max(n, 1), v);
  const custom = customRate != null && customRate > 0;
  const rate = custom ? customRate : tier.rate;
  if (n === 0) return { version: v, units: 0, tier, rate, custom, needsQuote: false, byUnits: 0, minimum: tier.minimum, minimumApplied: false, monthly: 0, effectivePerUnit: null };
  if (rate == null) return { version: v, units: n, tier, rate: null, custom: false, needsQuote: true, byUnits: null, minimum: tier.minimum, minimumApplied: false, monthly: null, effectivePerUnit: null };
  const byUnits = Math.round(n * rate * 100) / 100;
  const monthly = Math.max(byUnits, tier.minimum);
  return { version: v, units: n, tier, rate, custom, needsQuote: false, byUnits, minimum: tier.minimum, minimumApplied: monthly > byUnits, monthly, effectivePerUnit: Math.round((monthly / n) * 100) / 100 };
}

/** Days in the month of a YYYY-MM-DD date. */
export const daysInMonth = (date: string) => new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)), 0)).getUTCDate();

/**
 * Proration for the first invoice after the trial: the rest of the month, by the day, counting the start day.
 * Returns the charged days and the month's days; a start on the 1st charges the full month.
 */
export function prorationFor(startDate: string): { days: number; periodDays: number } {
  const periodDays = daysInMonth(startDate);
  return { days: periodDays - Number(startDate.slice(8, 10)) + 1, periodDays };
}

export type InvoiceAmounts = { subtotal: number; vat: number; total: number; proratedDays: number | null; periodDays: number | null };

/**
 * An invoice's amounts in cents, from a monthly fee in KES.
 * @param prorate the first invoice's proration, when the version prorates; null for a full month.
 */
export function invoiceAmounts(monthlyKes: number, opts: { prorate?: { days: number; periodDays: number } | null; vatRegistered?: boolean; vatRate?: number } = {}): InvoiceAmounts {
  const full = Math.round(monthlyKes * 100);
  const p = opts.prorate && opts.prorate.days < opts.prorate.periodDays ? opts.prorate : null;
  const subtotal = p ? Math.round((full * p.days) / p.periodDays) : full;
  const vat = opts.vatRegistered ? Math.round(subtotal * (opts.vatRate ?? PRICING.vatRate)) : 0;
  return { subtotal, vat, total: subtotal + vat, proratedDays: p ? p.days : null, periodDays: p ? p.periodDays : null };
}

/** YYYY-MM of the month after a YYYY-MM-DD or YYYY-MM date. */
export function nextPeriod(d: string): string {
  const y = Number(d.slice(0, 4)), m = Number(d.slice(5, 7));
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

export const kes = (n: number) => `KSh ${n.toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;

/**
 * The earliest month a scheduled pricing change may take effect (Terms §7: at least 30 days' written notice,
 * and never repricing an invoice already issued). With no price at all today (a 200+ portfolio awaiting its
 * first quote) the notice rule doesn't apply: agreeing a first price isn't a change.
 */
export function earliestEffectivePeriod(today: string, lastInvoicedPeriod: string | null, hasPriceToday: boolean, noticeDays = 30): string {
  const thisMonth = today.slice(0, 7);
  const notInvoiced = lastInvoicedPeriod && lastInvoicedPeriod >= thisMonth ? nextPeriod(lastInvoicedPeriod) : thisMonth;
  if (!hasPriceToday) return notInvoiced;
  const t = new Date(`${today}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + noticeDays);
  const noticed = t.getUTCDate() === 1 ? t.toISOString().slice(0, 7) : nextPeriod(t.toISOString().slice(0, 10));
  return noticed > notInvoiced ? noticed : notInvoiced;
}

export type IssueInput = {
  period: string; today: string; dueDate: string; units: number;
  /** The organisation's current pricing. */
  version: PricingVersion; customUnitPriceCents: number | null;
  /** A scheduled change due by this period, if any. */
  change: { id: string; toVersion: PricingVersion; toCustomUnitPriceCents: number | null } | null;
  /** True for the first invoice after the trial. */
  first: boolean;
  vatRegistered: boolean; vatRate?: number;
};
export type Issue = {
  period: string; plan: string; units: number; unit_price: number; amount: number; subtotal: number; vat_amount: number;
  prorated_days: number | null; period_days: number | null; pricing_version: PricingVersion; issued_on: string; due_date: string; change_id?: string;
};

/** The invoice the monthly job issues (the payload for public.subscription_apply), or null while a custom quote is needed. */
export function buildIssue(i: IssueInput): Issue | null {
  const version = i.change ? i.change.toVersion : i.version;
  const cents = i.change ? i.change.toCustomUnitPriceCents : i.customUnitPriceCents;
  const q = quote(i.units, version, cents != null ? cents / 100 : null);
  if (q.needsQuote || q.monthly == null) return null;
  const amt = invoiceAmounts(q.monthly, { prorate: i.first && schedule(version).prorateFirstInvoice ? prorationFor(i.today) : null, vatRegistered: i.vatRegistered, vatRate: i.vatRate });
  return {
    period: i.period, plan: q.tier.id, units: q.units, unit_price: Math.round((q.rate ?? 0) * 100), amount: amt.total, subtotal: amt.subtotal, vat_amount: amt.vat,
    prorated_days: amt.proratedDays, period_days: amt.periodDays, pricing_version: version, issued_on: i.today, due_date: i.dueDate,
    ...(i.change ? { change_id: i.change.id } : {}),
  };
}
