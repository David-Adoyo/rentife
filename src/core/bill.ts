/**
 * Itemised monthly bill for tenant messages: rent, each metered utility (units × rate) and each fixed
 * monthly charge, plus anything still owed from before, so the tenant sees exactly what they pay and why.
 * Pure. Money in cents.
 */
export type BillCharge = {
  charge_type: string;
  /** The organisation's name for the charge type (charge_types.name), e.g. "Water", "Garbage". */
  type_name?: string | null;
  period: string;
  /** Still owed on this charge, cents. */
  outstanding: number;
  description: string;
  source: string;
  due_date: string;
};
export type BillLine = { label: string; amount: number; detail?: string };
export type Bill = { lines: BillLine[]; total: number; text: string };

const kes = (cents: number) => (cents / 100).toLocaleString("en-KE", { maximumFractionDigits: 0 });
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");

/** "Water Nov 2026: 9 units (112 → 121) × KSh 150 + KSh 100 fixed" → { units: "9", rate: "150", fixed: "100" } */
export function meterDetail(description: string): { units: string; rate: string; fixed: string | null } | null {
  const m = description.match(/:\s*([\d.]+) units .*?× KSh ([\d.,]+)(?: \+ KSh ([\d,]+) fixed)?/);
  return m ? { units: m[1], rate: m[2], fixed: m[3] ?? null } : null;
}

/**
 * The bill for the payment due on `dueDate`: every charge still owed that falls due that month, itemised,
 * and one "Earlier balance" line for anything owed from before.
 */
const SW: Record<string, string> = { rent: "Kodi", water: "Maji", electricity: "Umeme", service_charge: "Ada ya huduma", garbage: "Taka", security: "Ulinzi",
  parking: "Maegesho", late_fee: "Faini ya kuchelewa", deposit: "Amana", opening_balance: "Salio la awali", other: "Mengineyo" };
const WORDS = { en: { units: "units", fixed: "fixed", earlier: "Earlier balance" }, sw: { units: "vipimo", fixed: "ada ya kudumu", earlier: "Salio la awali" } };

export function buildBill(charges: BillCharge[], dueDate: string, lang: "en" | "sw" = "en"): Bill {
  const w = WORDS[lang];
  const month = dueDate.slice(0, 7);
  const owed = charges.filter((c) => c.outstanding > 0 && c.due_date <= dueDate);
  const earlier = owed.filter((c) => c.due_date.slice(0, 7) < month).reduce((s, c) => s + c.outstanding, 0);
  const current = owed.filter((c) => c.due_date.slice(0, 7) === month);
  const order = (c: BillCharge) => (c.charge_type === "rent" ? 0 : c.source === "meter" ? 1 : 2);
  const lines: BillLine[] = current
    .sort((a, b) => order(a) - order(b) || a.charge_type.localeCompare(b.charge_type))
    .map((c) => {
      const label = (lang === "sw" && SW[c.charge_type]) || c.type_name?.trim() || cap(c.charge_type);
      const m = c.source === "meter" ? meterDetail(c.description) : null;
      return { label, amount: c.outstanding, ...(m ? { detail: `${m.units} ${w.units} × KSh ${m.rate}${m.fixed ? ` + KSh ${m.fixed} ${w.fixed}` : ""}` } : {}) };
    });
  if (earlier > 0) lines.push({ label: w.earlier, amount: earlier });
  const total = lines.reduce((s, l) => s + l.amount, 0);
  const text = lines.map((l) => (l.detail ? `${l.label} ${l.detail} = ${kes(l.amount)}` : `${l.label} ${kes(l.amount)}`)).join(", ");
  return { lines, total, text };
}

const SW_MONTHS = ["Januari", "Februari", "Machi", "Aprili", "Mei", "Juni", "Julai", "Agosti", "Septemba", "Oktoba", "Novemba", "Desemba"];
/** "2027-01-05" → "January" (or "Januari") */
export const monthName = (date: string, lang: "en" | "sw" = "en") => lang === "sw" ? SW_MONTHS[Number(date.slice(5, 7)) - 1]
  : new Date(`${date.slice(0, 7)}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });
