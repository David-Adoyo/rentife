import { parseStatement, parseWhen } from "../src/lib/payments/statement";

let pass = 0, fail = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  if (!ok) console.log("✘", name, "\n   got ", JSON.stringify(got), "\n   want", JSON.stringify(want));
};

eq("ISO date-time", parseWhen("2026-11-03 14:22:10"), "2026-11-03T14:22:10+03:00");
eq("Day-first with PM", parseWhen("03/11/2026 2:22:10 PM"), "2026-11-03T14:22:10+03:00");
eq("Nonsense date", parseWhen("yesterday"), null);

const mpesa = [
  ["Organization Name:", "Mwangaza Homes"],
  [],
  ["Receipt No.", "Completion Time", "Initiation Time", "Details", "Transaction Status", "Paid In", "Withdrawn", "Balance", "Balance Confirmed", "Reason Type", "Other Party Info", "Linked Transaction ID", "A/C No."],
  ["SKB1A2C3D4", "2026-11-03 14:22:10", "2026-11-03 14:22:10", "Pay Bill from 254712345678 - WANJIRU KAMAU Acc. SUN-B4", "Completed", "15,000.00", "", "45,000.00", "true", "Pay Bill Online", "254712345678 - WANJIRU KAMAU", "", "SUN-B4"],
  ["SKB1A2C3D5", "2026-11-03 15:00:00", "", "Pay Bill from 2547******321 - OTIENO OUMA Acc. sunb5", "Completed", "7000", "", "", "", "", "2547******321 - OTIENO OUMA", "", "sunb5"],
  ["SKB1A2C3D6", "2026-11-04 09:00:00", "", "Business Pay Bill Charge", "Completed", "", "-55.00", "", "", "", "", "", ""],
  ["SKB1A2C3D7", "2026-11-04 10:00:00", "", "Pay Bill from 254799999999 - X", "Failed", "500", "", "", "", "", "", "", ""],
  ["SKB1A2C3D4", "2026-11-03 14:22:10", "", "dup", "Completed", "15000", "", "", "", "", "", "", ""],
];
const r = parseStatement(mpesa);
eq("M-PESA statement recognised", r.format, "mpesa");
eq("two payments in, charge and failed skipped", r.payments.map((p) => [p.provider_ref, p.amount, p.bill_ref, p.payer_name, p.msisdn]), [
  ["SKB1A2C3D4", 1500000, "SUN-B4", "WANJIRU KAMAU", "254712345678"],
  ["SKB1A2C3D5", 700000, "sunb5", "OTIENO OUMA", "2547******321"],
]);
eq("skipped rows explained", r.skipped.map((s) => s.reason), ["Status “Failed”", "Repeated in the file (SKB1A2C3D4)"]);

const bank = [
  ["Transaction Date", "Value Date", "Narration", "Reference", "Debit", "Credit", "Balance"],
  ["03/11/2026", "03/11/2026", "MPESA C2B 254712345678 WANJIRU KAMAU Acc. SUN-B4", "FT26307ABC12", "", "15000.00", "100000"],
  ["04/11/2026", "04/11/2026", "ATM WITHDRAWAL", "FT26308XYZ", "2000", "", "98000"],
];
const b = parseStatement(bank);
eq("bank CSV recognised", b.format, "bank");
eq("bank credit kept, debit ignored", b.payments.map((p) => [p.provider_ref, p.amount, p.paid_at.slice(0, 10), p.bill_ref]), [["FT26307ABC12", 1500000, "2026-11-03", "SUN-B4"]]);
eq("no header → nothing", parseStatement([["a", "b"], ["1", "2"]]).payments.length, 0);

console.log(`statement: ${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
