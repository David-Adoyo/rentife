/**
 * Rentife's own subscription lifecycle (masterplan §7.16). Pure and deterministic.
 *
 *   free ──(first auto-matched payment)──▶ trial ──(trial ends: first invoice)──▶ active
 *   active ──(invoice unpaid after its due date)──▶ past_due ──(still unpaid grace days later)──▶ read_only
 *   past_due / read_only ──(all invoices paid)──▶ active
 *
 * Invoices: on trial end, then on the 1st of each month, for that month: occupied units × the plan's price per unit,
 * never less than the minimum (src/core/pricing.ts; legacy v1 or standard v2 per organisation). Due `dueDays` after issue.
 * Read-only stops landlords changing data; payment ingestion, receipts and the tenant portal never stop.
 */
export type SubStatus = "free" | "trial" | "active" | "past_due" | "read_only";
export type Sub = { status: SubStatus; trialEndsOn: string | null; lastInvoicedPeriod: string | null };
export type OpenInvoice = { dueDate: string; paid: boolean };
export type SubConfig = { trialDays: number; graceDays: number; dueDays: number };
export type Step = { status: SubStatus; trialEndsOn: string | null; issueFor: string | null; dunning: "due" | "overdue" | "read_only" | null };

export const addDays = (d: string, n: number) => { const t = new Date(`${d}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

/** First auto-matched payment: the trial starts. */
export function onFirstMatch(sub: Sub, today: string, cfg: SubConfig): Sub {
  return sub.status === "free" ? { ...sub, status: "trial", trialEndsOn: addDays(today, cfg.trialDays) } : sub;
}

/** One daily step: what the status becomes today, whether an invoice is due to be issued, and which reminder to send. */
export function dailyStep(sub: Sub, today: string, invoices: OpenInvoice[], cfg: SubConfig): Step {
  let status = sub.status;
  let issueFor: string | null = null;
  const period = today.slice(0, 7);
  if (status === "free") return { status, trialEndsOn: sub.trialEndsOn, issueFor: null, dunning: null };
  if (status === "trial") {
    if (sub.trialEndsOn && today >= sub.trialEndsOn) { status = "active"; issueFor = period; }
  } else if (sub.lastInvoicedPeriod !== period && today.slice(8, 10) === "01") {
    issueFor = period;
  } else if (sub.lastInvoicedPeriod && sub.lastInvoicedPeriod < period) {
    issueFor = period; // catch up a missed 1st
  }
  const unpaid = invoices.filter((i) => !i.paid);
  const oldest = unpaid.map((i) => i.dueDate).sort()[0];
  let dunning: Step["dunning"] = null;
  if (!unpaid.length) {
    if (status === "past_due" || status === "read_only") status = "active";
  } else if (oldest) {
    const late = daysBetween(oldest, today);
    if (late >= cfg.graceDays) { if (status !== "read_only") dunning = "read_only"; status = "read_only"; }
    else if (late > 0) { if (status === "active") dunning = "overdue"; if (status !== "read_only") status = "past_due"; }
    else if (late === 0) dunning = "due";
  }
  return { status, trialEndsOn: sub.trialEndsOn, issueFor, dunning };
}
