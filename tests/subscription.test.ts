import { addDays, dailyStep, onFirstMatch, type OpenInvoice, type Sub } from "../src/core/subscription";
import { quote, tierFor } from "../src/core/pricing";

let pass = 0, fail = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  if (!ok) console.log("✘", name, "\n   got ", JSON.stringify(got), "\n   want", JSON.stringify(want));
};
const cfg = { trialDays: 30, graceDays: 14, dueDays: 7 };

/* Pricing */
/* Legacy (v1) pricing, kept for organisations that existed before pricing v2 (full v2 tests: tests/pricing.test.ts) */
eq("12 units → Starter minimum KSh 960 (12 × 80)", [tierFor(12, "v1").id, quote(12, "v1").monthly], ["starter", 960]);
eq("5 units → Starter minimum KSh 800", quote(5, "v1").monthly, 800);
eq("58 units → Growth 58 × 60 = 3,480", [tierFor(58, "v1").id, quote(58, "v1").monthly], ["growth", 3480]);
eq("150 units → Agency 150 × 40 = 6,000", [tierFor(150, "v1").id, quote(150, "v1").monthly], ["agency", 6000]);
eq("0 occupied units → nothing to pay", quote(0, "v1").monthly, 0);

/* Full lifecycle simulated day by day (acceptance: signup → free → trial → paid → overdue → read-only → restored) */
let sub: Sub = { status: "free", trialEndsOn: null, lastInvoicedPeriod: null };
const invoices: (OpenInvoice & { period: string; issued: string })[] = [];
const log: string[] = [];
const events: Record<string, () => void> = {
  "2026-12-03": () => { sub = onFirstMatch(sub, "2026-12-03", cfg); log.push(`2026-12-03 first payment matched → ${sub.status} until ${sub.trialEndsOn}`); },
  "2027-01-05": () => { invoices.forEach((i) => (i.paid = true)); log.push("2027-01-05 landlord pays the first invoice"); },
  "2027-03-20": () => { invoices.forEach((i) => (i.paid = true)); log.push("2027-03-20 landlord pays everything owed"); },
};
for (let d = "2026-11-28"; d <= "2027-03-25"; d = addDays(d, 1)) {
  events[d]?.();
  const before = sub.status;
  const s = dailyStep(sub, d, invoices, cfg);
  if (s.issueFor) { invoices.push({ period: s.issueFor, issued: d, dueDate: addDays(d, cfg.dueDays), paid: false }); sub = { ...sub, lastInvoicedPeriod: s.issueFor }; log.push(`${d} invoice for ${s.issueFor}, due ${addDays(d, cfg.dueDays)}`); }
  sub = { ...sub, status: s.status };
  if (s.status !== before) log.push(`${d} ${before} → ${s.status}`);
  if (s.dunning) log.push(`${d} reminder: ${s.dunning}`);
}
const at = (re: RegExp) => log.find((l) => re.test(l))?.slice(0, 10);
eq("Free until the first matched payment, then a 30-day trial", at(/first payment matched → trial until 2027-01-02/), "2026-12-03");
eq("Trial ends → active, first invoice issued", [at(/trial → active/), at(/invoice for 2027-01/)], ["2027-01-02", "2027-01-02"]);
eq("Paid on time → stays active through January", log.some((l) => l.startsWith("2027-01") && /past_due/.test(l)), false);
eq("February invoice on the 1st", at(/invoice for 2027-02/), "2027-02-01");
eq("Unpaid after the due date → past due (reminder sent)", [at(/active → past_due/), at(/reminder: overdue/)], ["2027-02-09", "2027-02-09"]);
eq("14 days after the due date → read-only", at(/past_due → read_only/), "2027-02-22");
eq("Paying everything restores the account the same day", at(/read_only → active/), "2027-03-20");
eq("No invoice is issued twice for a month", new Set(invoices.map((i) => i.period)).size, invoices.length);
eq("Stays free with no matched payment (no invoices)", dailyStep({ status: "free", trialEndsOn: null, lastInvoicedPeriod: null }, "2027-02-01", [], cfg), { status: "free", trialEndsOn: null, issueFor: null, dunning: null });
console.log(log.map((l) => `  ${l}`).join("\n"));
require("node:fs").writeFileSync("docs/test-reports/stage11/lifecycle.txt", log.join("\n") + "\n");
console.log(`subscription: ${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
