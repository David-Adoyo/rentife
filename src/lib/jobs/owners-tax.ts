import "server-only";
import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { withJobsDb, type Sql } from "@/lib/db/short";
import { ownerStatement } from "@/core/statements";
import { taxForMonth, type TaxConfig } from "@/core/tax";
import { addMonths, todayKE } from "@/core/billing";
import { OwnerStatementDocument } from "@/lib/pdf/owner-statement";
import { siteUrl } from "@/lib/app/safe-next";
import { dateKE } from "@/lib/money";

const COMMERCIAL = ["shop", "office"];

/** Statement inputs straight from the ledger (no signed-in user in a scheduled job). */
async function inputs(sql: Sql, orgId: string, ownerId: string | null, period: string) {
  const next = addMonths(period, 1);
  const cash = await sql`select pr.name, l.kind, l.credit, l.debit from public.ledger_entries l join public.tenancies t on t.id = l.tenancy_id
    join public.units u on u.id = t.unit_id join public.properties pr on pr.id = u.property_id
    where l.org_id = ${orgId} and pr.owner_id is not distinct from ${ownerId} and l.kind in ('payment', 'reversal')
      and l.effective_date >= ${`${period}-01`}::date and l.effective_date < ${`${next}-01`}::date`;
  const exps = await sql`select e.description, e.category, e.amount, e.status, e.spent_on::text from public.expenses e join public.properties pr on pr.id = e.property_id
    where e.org_id = ${orgId} and pr.owner_id is not distinct from ${ownerId} and e.spent_on >= ${`${period}-01`}::date and e.spent_on < ${`${next}-01`}::date`;
  const units = await sql`select pr.name, u.status::text from public.units u join public.properties pr on pr.id = u.property_id where u.org_id = ${orgId} and pr.owner_id is not distinct from ${ownerId} and u.archived_at is null`;
  const [prev] = await sql`select carry_out from public.owner_statements where org_id = ${orgId} and owner_id is not distinct from ${ownerId} and period = ${addMonths(period, -1)}`;
  return { cash, exps, units, carriedIn: Number(prev?.carry_out ?? 0) };
}

/** On each organisation's statement day: prepare last month's statements and email owners who have an email. */
export async function runOwnerStatements(today = todayKE()) {
  return withJobsDb(async (sql) => {
    const period = addMonths(today.slice(0, 7), -1);
    const orgs = await sql`select id, name, contact_phone from public.organisations where archived_at is null and statement_day = ${Number(today.slice(8, 10))} and not is_demo`;
    let prepared = 0, emailed = 0;
    for (const o of orgs) {
      const owners = await sql`select id, full_name, email, commission_rate_bp, commission_fixed_per_unit from public.owners where org_id = ${o.id} and archived_at is null`;
      for (const w of owners) {
        const i = await inputs(sql, o.id, w.id, period);
        const rule = { rate_bp: Number(w.commission_rate_bp), fixed_per_unit: Number(w.commission_fixed_per_unit) };
        const r = ownerStatement({ received: i.cash.filter((c) => c.kind === "payment").map((c) => Number(c.credit)), reversed: i.cash.filter((c) => c.kind === "reversal").map((c) => Number(c.debit)),
          expenses: i.exps.map((e) => ({ amount: Number(e.amount), approved: e.status === "approved" })), occupiedUnits: i.units.filter((u) => u.status !== "vacant").length, rule, carriedIn: i.carriedIn });
        const names = [...new Set(i.units.map((u) => u.name as string))];
        const lines = { byProperty: names.map((n) => ({ name: n, units: i.units.filter((u) => u.name === n).length, occupied: i.units.filter((u) => u.name === n && u.status !== "vacant").length,
          received: i.cash.filter((c) => c.name === n).reduce((s, c) => s + Number(c.credit) - Number(c.debit), 0) })),
          expenses: i.exps.map((e) => ({ description: e.description, category: e.category, amount: Number(e.amount), status: e.status, spent_on: e.spent_on })) };
        let id: string;
        try { [{ id }] = await sql`select public.save_owner_statement(${o.id}, ${w.id}, ${period}, ${sql.json({ ...r, rule, lines } as never)}) as id`; } catch { continue; } // already remitted
        prepared++;
        if (!w.email || !process.env.RESEND_API_KEY) continue;
        const pdf = await renderToBuffer(createElement(OwnerStatementDocument, { org: o.name, orgPhone: o.contact_phone, logoUrl: `${siteUrl()}/brand/rentife-wordmark-white.png`, owner: w.full_name, period,
          generated: dateKE(today), ...r, rateLabel: `${rule.rate_bp / 100}%`, byProperty: lines.byProperty, expenseLines: lines.expenses, remittedRef: null }) as Parameters<typeof renderToBuffer>[0]);
        const res = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from: "Rentife <no-reply@rentife.co.ke>", to: w.email, subject: `Your statement for ${period} from ${o.name}`,
            html: `<p>Dear ${w.full_name},</p><p>Your statement from ${o.name} for ${period} is attached: collected KSh ${(r.gross / 100).toLocaleString("en-KE")}, net to you KSh ${(r.remit / 100).toLocaleString("en-KE")}.</p>`,
            attachments: [{ filename: `statement-${period}.pdf`, content: Buffer.from(pdf).toString("base64") }] }) });
        if (res.ok) { await sql`select public.mark_statement_emailed(${id})`; emailed++; }
      }
    }
    return { prepared, emailed };
  });
}

/** Tax due reminders to the landlord on T−5 and T−1 (§7.12), skipped once marked as filed. */
export async function runTaxReminders(today = todayKE()) {
  return withJobsDb(async (sql) => {
    const [c] = await sql`select * from public.tax_config where effective_from <= ${today}::date order by effective_from desc limit 1`;
    if (!c) return { queued: 0 };
    const cfg: TaxConfig = { rate_bp: c.rate_bp, due_day: c.due_day, band_min: Number(c.band_min), band_max: Number(c.band_max), non_resident_rate_bp: c.non_resident_rate_bp };
    const period = addMonths(today.slice(0, 7), -1);
    const due = `${today.slice(0, 7)}-${String(cfg.due_day).padStart(2, "0")}`;
    const daysLeft = Math.round((Date.parse(due) - Date.parse(today)) / 864e5);
    if (daysLeft !== 5 && daysLeft !== 1) return { queued: 0 };
    const rows = await sql`select l.org_id, pr.owner_id, coalesce(w.residency, o.residency) residency, sum(a.amount)::bigint gross
      from public.allocations a join public.ledger_entries l on l.id = a.ledger_entry_id join public.charges ch on ch.id = a.charge_id
      join public.tenancies t on t.id = ch.tenancy_id join public.units u on u.id = t.unit_id join public.properties pr on pr.id = u.property_id
      join public.organisations o on o.id = l.org_id left join public.owners w on w.id = pr.owner_id
      where ch.charge_type = 'rent' and l.kind in ('payment', 'reversal') and u.type not in ${sql(COMMERCIAL)}
        and l.effective_date >= ${`${period}-01`}::date and l.effective_date < ${`${today.slice(0, 7)}-01`}::date
        and not exists (select 1 from public.tax_filings f where f.org_id = l.org_id and f.owner_id is not distinct from pr.owner_id and f.period = ${period})
      group by 1, 2, 3`;
    const msgs = rows.map((r) => ({ ...taxForMonth(period, Number(r.gross), cfg, r.residency), org_id: r.org_id, owner_id: r.owner_id })).filter((x) => x.tax > 0)
      .map((x) => ({ org_id: x.org_id, kind: "alert", audience: "landlord", template: "tax_due", vars: { period: x.period, tax: x.tax, due_date: x.due_date }, dedupe_key: `tax:${x.owner_id ?? "own"}:${x.period}:${daysLeft}` }));
    if (!msgs.length) return { queued: 0 };
    const [{ n }] = await sql`select public.queue_messages(${sql.json(msgs as never)}) as n`;
    return { queued: Number(n) };
  });
}
