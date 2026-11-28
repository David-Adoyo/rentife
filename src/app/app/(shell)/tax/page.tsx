import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { appContext } from "@/lib/app/context";
import { ActionForm } from "@/components/app/ActionForm";
import { Card, PageHeader, input } from "@/components/app/ui";
import { PrintButton } from "@/components/app/PrintButton";
import { dateKE, ksh } from "@/lib/money";
import { label } from "@/core/billing";
import { TAX_DISCLAIMER } from "@/core/tax";
import { daysUntil, taxCentre } from "@/lib/tax";
import { markTaxFiled } from "../../owner-actions";

export const metadata: Metadata = { title: "Tax centre" };

/** Tax centre (masterplan §7.12): information only, from tax_config. No filing integration (no public API; no scraping). */
export default async function Tax() {
  const { supabase, org, role } = await appContext();
  if (!["owner", "accountant", "passive_owner"].includes(role)) redirect("/app");
  const t = await taxCentre(supabase, org.id);
  if (!t) return <p>Tax settings are missing. Please contact Rentife.</p>;
  const pct = (bp: number) => `${(bp / 100).toFixed(bp % 100 ? 2 : 1).replace(/\.0$/, "")}%`;
  return (
    <div className="space-y-8">
      <PageHeader eyebrow={org.name} title="Tax centre">
        <div className="flex gap-2 print:hidden"><a href="/app/tax/csv" className="btn btn-outline h-10">Export CSV</a><PrintButton label="PDF summary" /></div>
      </PageHeader>
      <p className="max-w-3xl rounded-2xl bg-partial/10 px-5 py-4 text-sm text-[#6b4a0c]">{TAX_DISCLAIMER}</p>
      <p className="text-sm text-ink-600">Monthly rental income: {pct(t.cfg.rate_bp)} of residential rent received, due by the {t.cfg.due_day}th of the following month. Annual band {ksh(t.cfg.band_min)} to {ksh(t.cfg.band_max)}. Non-resident rate {pct(t.cfg.non_resident_rate_bp)}. Settings from {dateKE(t.effective)}.</p>
      {t.people.map((p) => {
        const c = p.current, d = daysUntil(c.due_date, t.today);
        return (
          <section key={p.id ?? "own"} className="space-y-4">
            <h2 className="text-xl font-medium">{p.name}{p.residency === "non_resident" ? <span className="ml-2 rounded-full bg-plum-100 px-2.5 py-0.5 text-xs font-semibold text-plum-800">Non-resident</span> : null}</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <Card className="sm:col-span-2">
                <p className="text-sm text-ink-600">{label(c.period)}{c.period === t.currentPeriod ? " so far" : ""}: residential rent received</p>
                <p className="num mt-1 text-2xl font-semibold">{ksh(c.gross)}</p>
                <p className="mt-3 text-sm text-ink-600">Tax figure ({pct(p.residency === "non_resident" ? t.cfg.non_resident_rate_bp : t.cfg.rate_bp)})</p>
                <p className="num text-3xl font-semibold text-plum-800">{ksh(c.tax)}</p>
                <p className={`mt-1 text-sm ${c.filed ? "text-paid" : d < 0 ? "text-overdue" : d <= 5 ? "text-[#8a5c0f]" : "text-ink-600"}`}>
                  {c.filed ? `Filed · ${c.filed.reference}` : d < 0 ? `Was due ${dateKE(c.due_date)} (${-d} days ago)` : `Due ${dateKE(c.due_date)} · ${d} days left`}</p>
                {!c.filed && c.tax > 0 && role !== "passive_owner" && (
                  <ActionForm action={markTaxFiled} submit="Mark as filed" submitClass="btn btn-outline h-10 min-h-10" className="mt-3 flex flex-wrap items-end gap-2">
                    <input type="hidden" name="owner_id" value={p.id ?? ""} /><input type="hidden" name="period" value={c.period} />
                    <input type="hidden" name="gross" value={c.gross} /><input type="hidden" name="tax" value={c.tax} />
                    <input name="ref" required minLength={3} aria-label="iTax acknowledgement or payment reference" placeholder="Your iTax reference" className={`${input} mt-0 h-10 w-56`} />
                  </ActionForm>
                )}
              </Card>
              <Card>
                <p className="text-sm text-ink-600">Projected for the year</p>
                <p className="num mt-1 text-xl font-semibold">{ksh(p.band.projected)}</p>
                <p className={`mt-2 text-sm ${p.band.status === "within" ? "text-ink-600" : "text-[#8a5c0f]"}`}>
                  {p.band.status === "within" ? "Within the monthly rental income band." : p.band.status === "below" ? "Below the band: the monthly regime may not apply. Check with KRA or a tax adviser." : "Above the band: a different regime may apply. Check with KRA or a tax adviser."}</p>
              </Card>
            </div>
            <Card className="min-w-0">
              <div className="relative overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-600"><th className="py-2">Month</th><th className="text-right">Residential received</th><th className="text-right">Tax figure</th><th className="text-right">Due</th><th className="text-right">Commercial (separate)</th><th className="text-right">Filed</th></tr></thead>
                  <tbody>{[...p.months].reverse().map((m) => (
                    <tr key={m.period} className="border-b border-line/70"><td className="py-2">{label(m.period)}</td><td className="num text-right">{ksh(m.gross)}</td><td className="num text-right font-medium">{ksh(m.tax)}</td>
                      <td className="text-right">{dateKE(m.due_date)}</td><td className="num text-right text-ink-600">{m.commercial ? ksh(m.commercial) : "—"}</td><td className="text-right">{m.filed ? m.filed.reference : ""}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            </Card>
          </section>
        );
      })}
      <p className="text-xs text-ink-600">{TAX_DISCLAIMER} Direct filing to KRA (iTax/eRITS) is not available; Rentife only prepares the figures.</p>
    </div>
  );
}
