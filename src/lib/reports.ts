import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addMonths, todayKE } from "@/core/billing";

/** The reports suite (masterplan §10.16). Everything is read with the viewer's permissions (RLS). */
export type Report = { key: string; title: string; note: string; columns: string[]; rows: (string | number)[][]; money?: number[] };
const days = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5);

export async function reports(supabase: SupabaseClient, orgId: string, months = 6): Promise<Report[]> {
  const now = todayKE(), cur = now.slice(0, 7);
  const periods = Array.from({ length: months }, (_, i) => addMonths(cur, i - months + 1));
  const since = `${periods[0]}-01`;
  const [{ data: cash }, { data: charges }, { data: open }, { data: board }, { data: punct }, { data: readings }, { data: exps }, { data: tks }, { data: props }] = await Promise.all([
    supabase.from("cash_received").select("property_id, period, received, reversed").eq("org_id", orgId).gte("effective_date", since),
    supabase.from("charges").select("period, amount, charge_type").eq("org_id", orgId).gte("period", periods[0]),
    supabase.from("charge_balances").select("due_date, outstanding").eq("org_id", orgId).gt("outstanding", 0),
    supabase.from("unit_board").select("property_id, property_name, status").eq("org_id", orgId),
    supabase.from("rent_punctuality").select("tenancy_id, period, due_date, paid_on, status").eq("org_id", orgId).gte("period", periods[0]).lte("due_date", now),
    supabase.from("meter_readings").select("period, meter_type, consumption, units(property_id)").eq("org_id", orgId).eq("status", "confirmed").gte("period", periods[0]),
    supabase.from("expenses").select("property_id, amount, status, category").eq("org_id", orgId).gte("spent_on", since),
    supabase.from("tickets").select("property_id, status, created_at, closed_at").eq("org_id", orgId).gte("created_at", since),
    supabase.from("properties").select("id, name").eq("org_id", orgId).is("archived_at", null).order("name"),
  ]);
  const P = props ?? [];
  const net = (c: { received: number; reversed: number }) => Number(c.received) - Number(c.reversed);
  const out: Report[] = [];
  out.push({ key: "collection", title: "Collection rate by month", note: "Money received in the month against everything charged for that month.", columns: ["Month", "Charged", "Received", "Rate"], money: [1, 2],
    rows: periods.map((p) => { const due = (charges ?? []).filter((c) => c.period === p).reduce((s, c) => s + Number(c.amount), 0);
      const got = (cash ?? []).filter((c) => c.period === p).reduce((s, c) => s + net(c), 0); return [p, due, got, due ? `${Math.round((100 * got) / due)}%` : "—"]; }) });
  const buckets = [["Not yet due", -99999, 0], ["1–30 days", 1, 30], ["31–60 days", 31, 60], ["61–90 days", 61, 90], ["Over 90 days", 91, 99999]] as const;
  out.push({ key: "arrears", title: "Arrears ageing", note: "What tenants owe now, by how late it is.", columns: ["Age", "Charges", "Owed"], money: [2],
    rows: buckets.map(([l, lo, hi]) => { const m = (open ?? []).filter((c) => { const d = days(now, c.due_date); return d >= lo && d <= hi; }); return [l, m.length, m.reduce((s, c) => s + Number(c.outstanding), 0)]; }) });
  out.push({ key: "occupancy", title: "Occupancy by property", note: "Units today.", columns: ["Property", "Units", "Occupied", "On notice", "Vacant", "Occupancy"],
    rows: P.map((p) => { const u = (board ?? []).filter((b) => b.property_id === p.id); const occ = u.filter((b) => b.status === "occupied").length, nt = u.filter((b) => b.status === "notice").length;
      return [p.name, u.length, occ, nt, u.filter((b) => b.status === "vacant").length, u.length ? `${Math.round((100 * (occ + nt)) / u.length)}%` : "—"]; }) });
  out.push({ key: "income", title: "Income by property", note: `Received per month, last ${months} months.`, columns: ["Property", ...periods, "Total"], money: periods.map((_, i) => i + 1).concat(periods.length + 1),
    rows: P.map((p) => { const v = periods.map((m) => (cash ?? []).filter((c) => c.property_id === p.id && c.period === m).reduce((s, c) => s + net(c), 0)); return [p.name, ...v, v.reduce((s, x) => s + x, 0)]; }) });
  const byTen = new Map<string, { n: number; on: number; late: number }>();
  for (const r of punct ?? []) { const x = byTen.get(r.tenancy_id) ?? { n: 0, on: 0, late: 0 }; x.n++; if (r.paid_on && r.paid_on <= r.due_date) x.on++; else x.late++; byTen.set(r.tenancy_id, x); }
  const all = [...byTen.values()];
  out.push({ key: "punctuality", title: "Tenant payment punctuality", note: "Rent paid in full by the due date, for rent already due in the period.", columns: ["Measure", "Value"],
    rows: [["Rent charges due", all.reduce((s, x) => s + x.n, 0)], ["Paid on time", all.reduce((s, x) => s + x.on, 0)], ["Late or unpaid", all.reduce((s, x) => s + x.late, 0)],
      ["On-time rate", all.length ? `${Math.round((100 * all.reduce((s, x) => s + x.on, 0)) / Math.max(1, all.reduce((s, x) => s + x.n, 0)))}%` : "—"],
      ["Tenants always on time", all.filter((x) => x.n && x.on === x.n).length], ["Tenants late at least once", all.filter((x) => x.late).length]] });
  out.push({ key: "utilities", title: "Utilities consumption", note: "Billed units (m³ or kWh) per month.", columns: ["Property", "Meter", ...periods],
    rows: P.flatMap((p) => (["water", "electricity"] as const).map((t) => [p.name, t, ...periods.map((m) => (readings ?? []).filter((r) => r.period === m && r.meter_type === t
      && (r.units as unknown as { property_id: string }).property_id === p.id).reduce((s, r) => s + Number(r.consumption ?? 0), 0))])).filter((r) => (r.slice(2) as number[]).some((x) => x > 0)) });
  out.push({ key: "maintenance", title: "Maintenance costs", note: `Approved expenses and repair tickets, last ${months} months.`, columns: ["Property", "Tickets", "Closed", "Repairs (KSh)", "All expenses (KSh)"], money: [3, 4],
    rows: P.map((p) => { const t = (tks ?? []).filter((k) => k.property_id === p.id), e = (exps ?? []).filter((x) => x.property_id === p.id && x.status === "approved");
      return [p.name, t.length, t.filter((k) => k.status === "done").length, e.filter((x) => x.category === "repairs").reduce((s, x) => s + Number(x.amount), 0), e.reduce((s, x) => s + Number(x.amount), 0)]; }) });
  return out;
}

const cell = (v: unknown) => { const s = String(v ?? ""); return /^[=+\-@]/.test(s) ? `'${s}` : /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export const toCsv = (r: Report) => [r.columns.map(cell).join(","), ...r.rows.map((row) => row.map((v, i) => cell(r.money?.includes(i) && typeof v === "number" ? (v / 100).toFixed(2) : v)).join(","))].join("\r\n");
