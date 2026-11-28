import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { bandCheck, taxForMonth, type TaxConfig, type TaxMonth } from "@/core/tax";
import { addMonths, todayKE } from "@/core/billing";

const COMMERCIAL = new Set(["shop", "office"]);

/**
 * Tax centre data (masterplan §7.12): per owner (or the organisation's own properties), residential rent received
 * per month on a cash basis, the figure from tax_config, due dates, band check and filings. Commercial separate.
 */
export async function taxCentre(supabase: SupabaseClient, orgId: string) {
  const today = todayKE(), cur = today.slice(0, 7);
  const periods = Array.from({ length: 12 }, (_, i) => addMonths(cur, i - 11)); // the last 11 months and this month so far
  const [{ data: cfgRow }, { data: rent }, { data: owners }, { data: org }, { data: filings }, { data: props }] = await Promise.all([
    supabase.from("tax_config").select("*").lte("effective_from", today).order("effective_from", { ascending: false }).limit(1).single(),
    supabase.from("rent_received").select("owner_id, unit_type, period, amount").eq("org_id", orgId).gte("period", periods[0]),
    supabase.from("owners").select("id, full_name, residency").eq("org_id", orgId).is("archived_at", null),
    supabase.from("organisations").select("name, residency").eq("id", orgId).single(),
    supabase.from("tax_filings").select("owner_id, period, reference, filed_at").eq("org_id", orgId),
    supabase.from("properties").select("owner_id").eq("org_id", orgId).is("archived_at", null),
  ]);
  if (!cfgRow) return null;
  const cfg: TaxConfig = { rate_bp: cfgRow.rate_bp, due_day: cfgRow.due_day, band_min: Number(cfgRow.band_min), band_max: Number(cfgRow.band_max), non_resident_rate_bp: cfgRow.non_resident_rate_bp };
  const hasOwn = (props ?? []).some((p) => !p.owner_id);
  const who = [...(owners ?? []).map((o) => ({ id: o.id as string | null, name: o.full_name as string, residency: o.residency as "resident" | "non_resident" })),
    ...(hasOwn ? [{ id: null, name: `${org?.name} (own properties)`, residency: (org?.residency ?? "resident") as "resident" | "non_resident" }] : [])];
  return {
    cfg, note: cfgRow.note as string, today, effective: cfgRow.effective_from as string, currentPeriod: cur,
    people: who.map((w) => {
      const mine = (rent ?? []).filter((r) => r.owner_id === w.id);
      const months: (TaxMonth & { filed: { reference: string; filed_at: string } | null; commercial: number })[] = periods.map((p) => {
        const res = mine.filter((r) => r.period === p && !COMMERCIAL.has(r.unit_type)).reduce((s, r) => s + Number(r.amount), 0);
        const com = mine.filter((r) => r.period === p && COMMERCIAL.has(r.unit_type)).reduce((s, r) => s + Number(r.amount), 0);
        const f = (filings ?? []).find((x) => x.owner_id === w.id && x.period === p);
        return { ...taxForMonth(p, res, cfg, w.residency), filed: f ? { reference: f.reference, filed_at: f.filed_at } : null, commercial: com };
      });
      return { ...w, months, band: bandCheck(months.map((m) => m.gross), cfg), current: months.at(-1)! };
    }),
  };
}
export const daysUntil = (d: string, today: string) => Math.round((Date.parse(d) - Date.parse(today)) / 864e5);
