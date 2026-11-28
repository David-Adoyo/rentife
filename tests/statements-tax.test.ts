import { ownerStatement, roundShilling } from "../src/core/statements";
import { bandCheck, taxForMonth, type TaxConfig } from "../src/core/tax";

let pass = 0, fail = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  if (!ok) console.log("✘", name, "\n   got ", JSON.stringify(got), "\n   want", JSON.stringify(want));
};
const KSH = (n: number) => Math.round(n * 100);
const rule = { rate_bp: 800, fixed_per_unit: 0 }; // 8 %

/* Owner statements */
let s = ownerStatement({ received: [KSH(15000), KSH(15000), KSH(22000)], reversed: [], expenses: [{ amount: KSH(1500), approved: true }], occupiedUnits: 3, rule, carriedIn: 0 });
eq("gross = sum of receipts", s.gross, KSH(52000));
eq("commission 8% of 52,000 = 4,160", s.commission, KSH(4160));
eq("net remittance = 52,000 − 4,160 − 1,500 = 46,340", [s.due, s.remit, s.carryOut], [KSH(46340), KSH(46340), 0]);
s = ownerStatement({ received: [KSH(15000)], reversed: [], expenses: [{ amount: KSH(9000), approved: false }], occupiedUnits: 1, rule, carriedIn: 0 });
eq("unapproved expenses are not deducted", s.expenses, 0);
s = ownerStatement({ received: [KSH(15000), KSH(5000)], reversed: [KSH(5000)], expenses: [], occupiedUnits: 1, rule, carriedIn: 0 });
eq("reversals reduce gross", s.gross, KSH(15000));
s = ownerStatement({ received: [KSH(10000)], reversed: [], expenses: [{ amount: KSH(25000), approved: true }], occupiedUnits: 1, rule, carriedIn: 0 });
eq("expenses above income: nothing remitted, shortfall carried", [s.due, s.remit, s.carryOut], [KSH(-15800), 0, KSH(-15800)]);
s = ownerStatement({ received: [KSH(30000)], reversed: [], expenses: [], occupiedUnits: 2, rule, carriedIn: KSH(-15800) });
eq("carry is recovered next month", [s.due, s.remit, s.carryOut], [KSH(30000 - 2400 - 15800), KSH(11800), 0]);
s = ownerStatement({ received: [KSH(12345)], reversed: [], expenses: [], occupiedUnits: 0, rule: { rate_bp: 750, fixed_per_unit: 0 }, carriedIn: 0 });
eq("commission rounded to the nearest shilling (925.875 → 926)", s.commission, KSH(926));
s = ownerStatement({ received: [KSH(40000)], reversed: [], expenses: [], occupiedUnits: 4, rule: { rate_bp: 0, fixed_per_unit: KSH(500) }, carriedIn: 0 });
eq("fixed fee per occupied unit", s.commission, KSH(2000));
s = ownerStatement({ received: [], reversed: [], expenses: [], occupiedUnits: 0, rule, carriedIn: 0 });
eq("empty month", [s.gross, s.commission, s.due], [0, 0, 0]);
eq("roundShilling half up", roundShilling(150), 200);
// Reconciliation: across a year, remitted + commission + expenses + final carry = gross
let carry = 0, remitted = 0, comm = 0, exp = 0, gross = 0;
const months = [[KSH(50000), KSH(2000)], [KSH(48000), KSH(60000)], [KSH(51000), 0], [KSH(52000), KSH(3500)], [KSH(0), KSH(1000)], [KSH(49000), 0]];
for (const [g, e] of months) {
  const r = ownerStatement({ received: [g], reversed: [], expenses: e ? [{ amount: e, approved: true }] : [], occupiedUnits: 4, rule, carriedIn: carry });
  remitted += r.remit; comm += r.commission; exp += r.expenses; gross += r.gross; carry = r.carryOut;
}
eq("six months reconcile to the cent: remitted + commission + expenses − carry = gross", remitted + comm + exp - carry, gross);

/* Tax (values here mirror tax_config, but the code never assumes them) */
const cfg: TaxConfig = { rate_bp: 750, due_day: 20, band_min: KSH(288000), band_max: KSH(15000000), non_resident_rate_bp: 3000 };
eq("7.5% of KSh 120,000 = 9,000, due 20 Dec", taxForMonth("2026-11", KSH(120000), cfg), { period: "2026-11", gross: KSH(120000), tax: KSH(9000), due_date: "2026-12-20" });
eq("December's figure is due 20 January", taxForMonth("2026-12", KSH(1000), cfg).due_date, "2027-01-20");
eq("rounded to the nearest shilling: 7.5% of 12,345 = 925.875 → 926", taxForMonth("2026-11", KSH(12345), cfg).tax, KSH(926));
eq("rate comes from config, not code (10%)", taxForMonth("2026-11", KSH(100000), { ...cfg, rate_bp: 1000 }).tax, KSH(10000));
eq("non-resident rate (from config) when the owner is non-resident", taxForMonth("2026-11", KSH(100000), cfg, "non_resident").tax, KSH(30000));
eq("band: 12 × 20,000 = 240,000 is below 288,000", bandCheck(Array(12).fill(KSH(20000)), cfg), { projected: KSH(240000), status: "below" });
eq("band: within", bandCheck(Array(12).fill(KSH(100000)), cfg).status, "within");
eq("band: 3 months of 1.5 million projects to 18 million (above)", bandCheck([KSH(1500000), KSH(1500000), KSH(1500000)], cfg), { projected: KSH(18000000), status: "above" });
eq("band: no data", bandCheck([], cfg), { projected: 0, status: "below" });

console.log(`statements and tax: ${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
