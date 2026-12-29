import "server-only";
import QRCode from "qrcode";
import { withJobsDb, type Sql } from "@/lib/db/short";
import { siteUrl } from "@/lib/app/safe-next";
import type { Party, StatementData } from "@/lib/pdf/billing";
import type { ReceiptData } from "@/lib/pdf/receipt";
import { todayKE } from "@/core/billing";
import { brandColor, logoUrl, onBrand } from "@/lib/branding";

const logo = () => `${siteUrl()}/brand/rentife-wordmark-white.png`;

async function party(sql: Sql, tenancyId: string): Promise<Party | null> {
  const [r] = await sql`select o.name org, o.contact_phone, tn.full_name, tn.phones, u.unit_code, u.label, p.name property, p.logo_path, p.brand_color, ps.method, ps.shortcode, ps.bank_account_hint
    from public.tenancies t join public.organisations o on o.id = t.org_id join public.tenants tn on tn.id = t.tenant_id
    join public.units u on u.id = t.unit_id join public.properties p on p.id = u.property_id left join public.payment_settings ps on ps.org_id = t.org_id
    where t.id = ${tenancyId}`;
  if (!r) return null;
  return { org: r.org, orgPhone: r.contact_phone, tenant: r.full_name, phone: r.phones?.[0] ?? null, unitCode: r.unit_code, unitLabel: r.label, property: r.property,
    pay: r.method ? { method: r.method, shortcode: r.shortcode, bankAccountHint: r.bank_account_hint ?? "" } : null, logoUrl: logo(),
    brand: brandColor(r.brand_color), brandText: onBrand(brandColor(r.brand_color)), propertyLogo: logoUrl(r.logo_path) };
}

/** Statement for a tenancy that belongs to this tenant (checked here). */
export async function portalStatement(tenantId: string, tenancyId: string): Promise<StatementData | null> {
  return withJobsDb(async (sql) => {
    const [own] = await sql`select 1 from public.tenancies where id = ${tenancyId} and tenant_id = ${tenantId}`;
    if (!own) return null;
    const p = await party(sql, tenancyId);
    if (!p) return null;
    const lines = await sql`select effective_date::text d, description, debit, credit, running_balance from public.statement_lines where tenancy_id = ${tenancyId} order by effective_date, id`;
    return { ...p, from: null, to: todayKE(), opening: 0, generatedOn: todayKE(),
      lines: lines.map((l) => ({ date: l.d, description: l.description, debit: Number(l.debit), credit: Number(l.credit), balance: Number(l.running_balance) })),
      closing: lines.length ? Number(lines.at(-1)!.running_balance) : 0 };
  });
}

export async function portalReceipt(tenantId: string, receiptId: string): Promise<ReceiptData | null> {
  return withJobsDb(async (sql) => {
    const [r] = await sql`select r.*, p.provider_ref, p.paid_at, p.channel, p.payer_name from public.receipts r join public.payments p on p.id = r.payment_id
      join public.tenancies t on t.id = r.tenancy_id where r.id = ${receiptId} and t.tenant_id = ${tenantId}`;
    if (!r) return null;
    const pt = await party(sql, r.tenancy_id);
    const [entry] = await sql`select id from public.ledger_entries where payment_id = ${r.payment_id} and tenancy_id = ${r.tenancy_id} and kind = 'payment'`;
    const allocs = entry ? await sql`select a.amount, c.description from public.allocations a join public.charges c on c.id = a.charge_id where a.ledger_entry_id = ${entry.id} and a.amount > 0` : [];
    const [bal] = entry ? await sql`select running_balance from public.statement_lines where id = ${entry.id}` : [];
    const used = allocs.reduce((s, a) => s + Number(a.amount), 0);
    const verifyUrl = `${siteUrl()}/r/${r.verify_code}`;
    return { org: pt!.org, orgPhone: pt!.orgPhone, logoUrl: pt!.brandText === "#ffffff" ? logo() : logo().replace("-white", ""), brand: pt!.brand, brandText: pt!.brandText, propertyLogo: pt!.propertyLogo, number: r.number, paidAt: r.paid_at, amount: Number(r.amount), ref: r.provider_ref,
      channel: ["c2b", "stk", "ratiba"].includes(r.channel) ? "M-Pesa" : r.channel === "import" ? "M-Pesa (statement)" : r.channel,
      tenant: pt!.tenant, unitCode: pt!.unitCode, property: pt!.property, payer: r.payer_name, applied: allocs.map((a) => ({ description: a.description, amount: Number(a.amount) })),
      credit: Math.max(0, Number(r.amount) - used), balanceAfter: Number(bal?.running_balance ?? 0),
      qr: await QRCode.toDataURL(verifyUrl, { margin: 0, width: 240, color: { dark: "#4a2052", light: "#ffffff" } }), verifyUrl, voided: !!r.voided_at };
  });
}

/**
 * Rent history over the last 12 months (masterplan §7.14): each rent charge, when it was fully paid (the date of
 * the payment that cleared it) and whether that was on or before the due date.
 */
export async function rentHistory(sql: Sql, tenancyId: string) {
  const since = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
  const rows = await sql`select c.id, c.period, c.due_date::text due, c.amount, c.status,
      (select max(l.effective_date)::text from public.allocations a join public.ledger_entries l on l.id = a.ledger_entry_id where a.charge_id = c.id and a.amount > 0) paid_on
    from public.charges c where c.tenancy_id = ${tenancyId} and c.charge_type = 'rent' and c.due_date >= ${since}::date and c.due_date <= current_date order by c.due_date`;
  const months = rows.map((r) => ({ period: r.period as string, due: r.due as string, amount: Number(r.amount),
    paidOn: r.status === "paid" ? (r.paid_on as string | null) : null, status: r.status as string }));
  const paid = months.filter((m) => m.paidOn);
  const onTime = paid.filter((m) => m.paidOn! <= m.due).length;
  const late = paid.filter((m) => m.paidOn! > m.due);
  const avgLate = late.length ? Math.round(late.reduce((s, m) => s + (Date.parse(m.paidOn!) - Date.parse(m.due)) / 864e5, 0) / late.length) : 0;
  return { months, charged: months.length, onTime, late: late.length, avgDaysLate: avgLate, unpaid: months.filter((m) => !m.paidOn && m.status !== "waived").length };
}

export async function portalLetter(tenantId: string, tenancyId: string) {
  return withJobsDb(async (sql) => {
    const [t] = await sql`select t.start_date::text, t.end_date::text, t.rent_amount, t.status from public.tenancies t where t.id = ${tenancyId} and t.tenant_id = ${tenantId}`;
    if (!t) return null;
    const p = await party(sql, tenancyId);
    const h = await rentHistory(sql, tenancyId);
    const summary = { start: t.start_date, end: t.end_date, rent: Number(t.rent_amount), charged: h.charged, onTime: h.onTime, late: h.late, avgDaysLate: h.avgDaysLate, unpaid: h.unpaid };
    const [{ code }] = await sql`select public.portal_issue_letter(${tenantId}, ${tenancyId}, ${sql.json(summary)}) as code`;
    const verifyUrl = `${siteUrl()}/v/${code}`;
    return { party: p!, summary, months: h.months, code: code as string, verifyUrl, issued: todayKE(),
      qr: await QRCode.toDataURL(verifyUrl, { margin: 0, width: 240, color: { dark: "#4a2052", light: "#ffffff" } }) };
  });
}
