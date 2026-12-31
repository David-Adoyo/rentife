/**
 * Website pricing content. Every figure comes from src/core/pricing.ts (the single source shared with
 * billing): change prices there, never here. These are the prices for new customers (PRICING.current).
 */
import { PRICING, quote, schedule, type Tier } from "@/core/pricing";

export { quote, tierFor } from "@/core/pricing";
export type { Tier };

/** The bands shown on the website. */
export const tiers: Tier[] = schedule(PRICING.current).tiers;
/** The lowest published rate, for "From KSh … per occupied unit". */
export const fromRate = Math.max(...tiers.map((t) => t.rate ?? 0));
export const lowestRate = Math.min(...tiers.filter((t) => t.rate != null).map((t) => t.rate as number));
export const minimum = tiers[0].minimum;
/** Units from which a custom quote applies. */
export const quoteFrom = tiers.find((t) => t.rate == null)?.minUnits ?? null;
export const vatPercent = Math.round(PRICING.vatRate * 100);

/**
 * How Rentife starts, said the same way everywhere (it is what the subscription engine does: src/core/subscription.ts):
 * free setup is our help getting you started; the software is free until the first automatic match, and the trial follows.
 */
export const trialDays = PRICING.trialDays;
export const trialLine = `Free until your first payment is matched automatically, then a ${trialDays}-day free trial`;

export const ksh = (n: number) => `KSh ${n.toLocaleString("en-KE", { maximumFractionDigits: 0 })}`;

/** Monthly fee for the website (custom-quote portfolios return null). */
export const monthlyPrice = (units: number) => quote(units).monthly;

/** In every band: features that exist in the product today. */
export const included = [
  "Automated M-Pesa reconciliation",
  "Payments straight to your own Paybill or Till",
  "Automated rent receipts",
  "Arrears tracking and reminder schedules",
  "Utility and deposit management",
  "Property inspections",
  "Caretaker access",
  "Owner statements and reporting",
  "Multi-property management",
];

/** The pricing terms, in plain words, shown beside the prices. */
export const terms = [
  "You pay only for occupied units. Vacant units are free.",
  `One rate for your whole portfolio, set by its size: the rate for your band applies to every occupied unit.`,
  `Minimum ${ksh(minimum)} a month.`,
  "Setup is free: our team helps you get started at no cost.",
  `${trialLine}. Your first invoice comes after the trial.`,
  `Prices exclude VAT. Where VAT applies, ${vatPercent}% is added and shown separately on your invoice.`,
  "No hidden charges: no setup fee, and no cut of the rent your tenants pay you.",
  "Cancel any time from your account or by email. Only the current month’s fee stays payable, and you can export your records.",
];
