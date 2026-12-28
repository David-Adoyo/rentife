import { buildBill, meterDetail, monthName, type BillCharge } from "../src/core/bill";

let pass = 0, fail = 0; const out: string[] = [];
const eq = (n: string, got: unknown, want: unknown) => { const ok = JSON.stringify(got) === JSON.stringify(want); ok ? pass++ : fail++; out.push(`${ok ? "✔" : "✘"} ${n}${ok ? "" : `\n   got  ${JSON.stringify(got)}\n   want ${JSON.stringify(want)}`}`); };

const rent: BillCharge = { charge_type: "rent", type_name: "Rent", period: "2027-01", outstanding: 1500000, description: "Rent Jan 2027", source: "billing_run", due_date: "2027-01-05" };
const water: BillCharge = { charge_type: "water", type_name: "Water", period: "2026-12", outstanding: 135000, description: "Water Dec 2026: 9 units (112 → 121) × KSh 150", source: "meter", due_date: "2027-01-05" };
const power: BillCharge = { charge_type: "electricity", type_name: "Electricity", period: "2026-12", outstanding: 112500, description: "Electricity Dec 2026: 45 units (1200 → 1245) × KSh 25", source: "meter", due_date: "2027-01-05" };
const garbage: BillCharge = { charge_type: "garbage", type_name: "Garbage collection", period: "2027-01", outstanding: 30000, description: "Garbage Jan 2027", source: "recurring", due_date: "2027-01-05" };

eq("Meter description parsed", meterDetail(water.description), { units: "9", rate: "150", fixed: null });
eq("Meter with fixed fee parsed", meterDetail("Water Dec 2026: 4.5 units (10 → 14.5) × KSh 120 + KSh 100 fixed"), { units: "4.5", rate: "120", fixed: "100" });
const b = buildBill([garbage, power, water, rent], "2027-01-05");
eq("Itemised text: rent, meters with units × rate, then fixed charges", b.text, "Rent 15,000, Electricity 45 units × KSh 25 = 1,125, Water 9 units × KSh 150 = 1,350, Garbage collection 300");
eq("Total is the sum of the lines", b.total, 1500000 + 135000 + 112500 + 30000);
eq("Earlier unpaid charges become one 'Earlier balance' line", buildBill([rent, { ...rent, period: "2026-12", due_date: "2026-12-05", outstanding: 200000 }], "2027-01-05").text, "Rent 15,000, Earlier balance 2,000");
eq("Part-paid charges show only what's still owed", buildBill([{ ...rent, outstanding: 500000 }, water], "2027-01-05").text, "Rent 5,000, Water 9 units × KSh 150 = 1,350");
eq("Paid charges and later charges are left out", buildBill([{ ...water, outstanding: 0 }, rent, { ...rent, period: "2027-02", due_date: "2027-02-05" }], "2027-01-05").text, "Rent 15,000");
eq("Unknown type falls back to a readable label", buildBill([{ ...garbage, type_name: null, charge_type: "service_charge" }], "2027-01-05").text, "Service charge 300");
eq("Month name for the message", monthName("2027-01-05"), "January");
eq("Kiswahili month name", monthName("2027-01-05", "sw"), "Januari");
eq("Kiswahili bill lines", buildBill([garbage, water, rent], "2027-01-05", "sw").text, "Kodi 15,000, Maji 9 vipimo × KSh 150 = 1,350, Taka 300");

require("node:fs").mkdirSync("docs/test-reports/demo", { recursive: true });
require("node:fs").writeFileSync("docs/test-reports/demo/bill.txt", `Itemised bill tests — ${pass} passed, ${fail} failed\n\n${out.join("\n")}\n`);
console.log(`bill: ${pass} passed, ${fail} failed`); if (fail) { console.log(out.filter((l) => l.startsWith("✘")).join("\n")); process.exit(1); }
