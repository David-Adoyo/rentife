/**
 * Rental income tax figures (masterplan §7.12). Information only, never advice. Every number comes from `tax_config`,
 * never from code: rate (basis points), due day of the following month, the annual eligibility band, and the
 * non-resident rate. Money in cents; the tax is rounded to the nearest shilling.
 */
export type TaxConfig = { rate_bp: number; due_day: number; band_min: number; band_max: number; non_resident_rate_bp: number };
export type TaxMonth = { period: string; gross: number; tax: number; due_date: string };

const next = (p: string) => { const [y, m] = p.split("-").map(Number); return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`; };

export function taxForMonth(period: string, gross: number, cfg: TaxConfig, residency: "resident" | "non_resident" = "resident"): TaxMonth {
  const rate = residency === "non_resident" ? cfg.non_resident_rate_bp : cfg.rate_bp;
  return { period, gross, tax: Math.round((gross * rate) / 10000 / 100) * 100, due_date: `${next(period)}-${String(cfg.due_day).padStart(2, "0")}` };
}

/**
 * Projected annual residential rent: the last 12 months received, or (with fewer months) the monthly average × 12.
 * Warns when the projection is outside the configured band (where the monthly regime may not apply).
 */
export function bandCheck(monthly: number[], cfg: TaxConfig): { projected: number; status: "below" | "within" | "above" } {
  const last = monthly.slice(-12);
  const projected = last.length >= 12 ? last.reduce((s, x) => s + x, 0) : last.length ? Math.round((last.reduce((s, x) => s + x, 0) / last.length) * 12) : 0;
  return { projected, status: projected < cfg.band_min ? "below" : projected > cfg.band_max ? "above" : "within" };
}

export const TAX_DISCLAIMER = "These are estimates, not tax advice. Rentife works them out only from the rent recorded here and the rates in its tax settings: it doesn’t see your other income or expenses, it can’t confirm which regime applies to you, and it doesn’t file for you. Confirm with KRA or a tax adviser before filing.";
