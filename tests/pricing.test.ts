import { buildIssue, earliestEffectivePeriod, invoiceAmounts, nextPeriod, PRICING, prorationFor, quote, tierFor, tierLabel } from "../src/core/pricing";

let pass = 0, fail = 0;
const out: string[] = [];
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  out.push(`${ok ? "✔" : "✘"} ${name}${ok ? "" : `\n   got  ${JSON.stringify(got)}\n   want ${JSON.stringify(want)}`}`);
};

/* The brief's expected monthly fees (v2, KES, excluding VAT) */
const expected: [number, number | null][] = [[0, 0], [1, 1200], [10, 1200], [20, 2400], [30, 3600], [49, 5880], [50, 5500], [99, 10890], [100, 10000], [199, 19900], [200, null], [350, null]];
for (const [u, want] of expected) eq(`v2 ${u} occupied units → ${want == null ? "custom quotation" : `KSh ${want.toLocaleString("en-KE")}`}`, quote(u).monthly, want);

/* Thresholds: the band's rate applies to the whole portfolio */
eq("49 → 50: fee drops (5,880 → 5,500) because 110 applies to all 50", [quote(49).monthly, quote(50).monthly, quote(50).rate], [5880, 5500, 110]);
eq("99 → 100: fee drops (10,890 → 10,000) because 100 applies to all 100", [quote(99).monthly, quote(100).monthly, quote(100).rate], [10890, 10000, 100]);
eq("Tiers by size", [1, 49, 50, 99, 100, 199, 200].map((u) => tierFor(u).id), ["units_1_49", "units_1_49", "units_50_99", "units_50_99", "units_100_199", "units_100_199", "units_200_plus"]);
eq("Minimum applies up to 9 units, not from 10", [quote(9).minimumApplied, quote(10).minimumApplied, quote(11).minimumApplied, quote(11).monthly], [true, false, false, 1320]);
eq("Effective per unit: 1 unit pays 1,200; 30 units pay 120", [quote(1).effectivePerUnit, quote(30).effectivePerUnit, quote(5).effectivePerUnit], [1200, 120, 240]);
eq("200+ needs a quote and has no fee", [quote(200).needsQuote, quote(200).monthly, quote(200).rate], [true, null, null]);
eq("Custom quote: 250 units × KSh 90 agreed = 22,500", [quote(250, "v2", 90).monthly, quote(250, "v2", 90).custom, quote(250, "v2", 90).needsQuote], [22500, true, false]);
eq("Custom rate still respects the minimum: 5 × 90 → 1,200", quote(5, "v2", 90).monthly, 1200);
eq("Vacant units are free: only occupied units are counted (8 occupied of 20)", quote(8).monthly, 1200);
eq("Multiple properties: one portfolio total (12 + 25 + 18 = 55 units → 55 × 110)", quote(12 + 25 + 18).monthly, 6050);
eq("Fractional or negative input is safe", [quote(30.7).monthly, quote(-3).monthly], [3600, 0]);

/* Legacy v1 is unchanged (existing customers) */
eq("v1 12 units → Starter 960", [tierFor(12, "v1").id, quote(12, "v1").monthly], ["starter", 960]);
eq("v1 5 units → Starter minimum 800", quote(5, "v1").monthly, 800);
eq("v1 58 units → Growth 3,480 (the demo org's invoice)", [tierFor(58, "v1").id, quote(58, "v1").monthly], ["growth", 3480]);
eq("v1 150 units → Agency 6,000", [tierFor(150, "v1").id, quote(150, "v1").monthly], ["agency", 6000]);
eq("v1 0 units → 0", quote(0, "v1").monthly, 0);
eq("v1 never needs a quote (Agency is open-ended)", quote(5000, "v1").monthly, 200000);
eq("New organisations default to v2", PRICING.current, "v2");
eq("Labels resolve from invoice tier ids", [tierLabel("growth"), tierLabel("units_50_99", "v2"), tierLabel("x")], ["Growth", "50–99 units", "x"]);

/* Invoices: proration, VAT, cents */
eq("Proration: trial ends 28 Dec → 4 of 31 days", prorationFor("2026-12-28"), { days: 4, periodDays: 31 });
eq("Proration: start on the 1st → full month", prorationFor("2027-02-01"), { days: 28, periodDays: 28 });
eq("Proration: leap February 15th → 15 of 29 days", prorationFor("2028-02-15"), { days: 15, periodDays: 29 });
eq("First invoice 30 units from 28 Dec: 3,600 × 4/31 = KSh 464.52", invoiceAmounts(3600, { prorate: prorationFor("2026-12-28") }), { subtotal: 46452, vat: 0, total: 46452, proratedDays: 4, periodDays: 31 });
eq("Full month, not VAT-registered: no VAT", invoiceAmounts(3600), { subtotal: 360000, vat: 0, total: 360000, proratedDays: null, periodDays: null });
eq("Full month, VAT-registered: 16% added", invoiceAmounts(3600, { vatRegistered: true }), { subtotal: 360000, vat: 57600, total: 417600, proratedDays: null, periodDays: null });
eq("Prorating the minimum too: 1 unit from 16 Jan → 1,200 × 16/31", invoiceAmounts(1200, { prorate: prorationFor("2027-01-16") }).subtotal, 61935);
eq("Next period across a year end", [nextPeriod("2026-12-25"), nextPeriod("2027-01")], ["2027-01", "2027-02"]);

/* Admin-scheduled changes: 30 days' notice (Terms §7), never repricing an issued invoice */
eq("Notice: on 25 Dec, earliest is February (1 Feb is 38 days away; 1 Jan only 7)", earliestEffectivePeriod("2026-12-25", "2026-12", true), "2027-02");
eq("Notice: on 1 Dec, 30 days lands on 31 Dec → January", earliestEffectivePeriod("2026-12-01", "2026-12", true), "2027-01");
eq("Notice: on 2 Dec, 1 Jan is exactly 30 days away → January", earliestEffectivePeriod("2026-12-02", "2026-12", true), "2027-01");
eq("Notice: on 3 Dec → February", earliestEffectivePeriod("2026-12-03", "2026-12", true), "2027-02");
eq("Already invoiced ahead (January issued) → no earlier than February", earliestEffectivePeriod("2026-12-01", "2027-01", true), "2027-02");
eq("First quote for a 200+ portfolio with no price: this month, no notice needed", earliestEffectivePeriod("2026-12-25", null, false), "2026-12");

/* The monthly job's invoices (payload for subscription_apply) */
const base = { period: "2027-02", today: "2027-02-01", dueDate: "2027-02-08", version: "v2" as const, customUnitPriceCents: null, change: null, first: false, vatRegistered: false };
eq("Job: v2 30 units on the 1st → 3,600.00, no VAT, full month", buildIssue({ ...base, units: 30 }), { period: "2027-02", plan: "units_1_49", units: 30, unit_price: 12000, amount: 360000, subtotal: 360000, vat_amount: 0, prorated_days: null, period_days: null, pricing_version: "v2", issued_on: "2027-02-01", due_date: "2027-02-08" });
eq("Job: legacy customer unchanged (58 units v1 → 3,480, Growth)", [buildIssue({ ...base, units: 58, version: "v1" })?.amount, buildIssue({ ...base, units: 58, version: "v1" })?.plan], [348000, "growth"]);
eq("Job: legacy first invoice is NOT prorated (existing behaviour kept)", buildIssue({ ...base, units: 58, version: "v1", first: true, today: "2026-12-28", period: "2026-12" })?.amount, 348000);
eq("Job: v2 first invoice after trial on 28 Dec → 4/31 of 3,600", [buildIssue({ ...base, units: 30, first: true, today: "2026-12-28", period: "2026-12" })?.amount, buildIssue({ ...base, units: 30, first: true, today: "2026-12-28", period: "2026-12" })?.prorated_days], [46452, 4]);
eq("Job: scheduled migration v1 → v2 prices with v2 and carries the change id", (({ amount, pricing_version, change_id }) => ({ amount, pricing_version, change_id }))(buildIssue({ ...base, units: 58, version: "v1", change: { id: "c1", toVersion: "v2", toCustomUnitPriceCents: null } })!), { amount: 638000, pricing_version: "v2", change_id: "c1" });
eq("Job: 250 units on v2 with no quote → no invoice", buildIssue({ ...base, units: 250 }), null);
eq("Job: 250 units with an agreed KSh 90 → 22,500", buildIssue({ ...base, units: 250, customUnitPriceCents: 9000 })?.amount, 2250000);
eq("Job: VAT-registered adds 16%", [buildIssue({ ...base, units: 30, vatRegistered: true })?.subtotal, buildIssue({ ...base, units: 30, vatRegistered: true })?.vat_amount, buildIssue({ ...base, units: 30, vatRegistered: true })?.amount], [360000, 57600, 417600]);
eq("Job: 0 occupied units → a KSh 0 invoice (marked paid by the database)", buildIssue({ ...base, units: 0 })?.amount, 0);
eq("Job: occupancy change mid-month only affects the next invoice (Feb 30 units, Mar 52 units)", [buildIssue({ ...base, units: 30 })?.amount, buildIssue({ ...base, units: 52, period: "2027-03", today: "2027-03-01" })?.amount], [360000, 572000]);

const report = [`Rentife pricing v2 unit tests — ${pass} passed, ${fail} failed`, "", ...out, ""].join("\n");
require("node:fs").writeFileSync("docs/test-reports/pricing-v2/pricing.txt", report);
console.log(`pricing: ${pass} passed, ${fail} failed`);
if (fail) { console.log(out.filter((l) => l.startsWith("✘")).join("\n")); process.exit(1); }
