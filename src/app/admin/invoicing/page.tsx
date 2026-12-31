import type { Metadata } from "next";
import Link from "next/link";
import { adminDb } from "@/lib/admin/db";
import { requireAdmin } from "@/lib/admin/session";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { invoiceAmounts, isVersion, PRICING, quote, schedule } from "@/core/pricing";

export const metadata: Metadata = { title: "Invoicing" };
export const dynamic = "force-dynamic";
const ksh = (cents: number) => `KSh ${(cents / 100).toLocaleString("en-KE", { maximumFractionDigits: 0 })}`;

/**
 * Invoicing control: every organisation with its occupied units (vacant units are never billed), what its next
 * invoice comes to, what it has been invoiced and what is unpaid. "Invoice" opens the organisation's invoice form.
 */
export default async function Invoicing() {
  const admin = await requireAdmin();
  const sql = adminDb();
  const settings = Object.fromEntries((await sql`select key, value from public.platform_settings where key in ('vat_registered', 'vat_rate')`).map((r) => [r.key, r.value]));
  const vatRegistered = settings.vat_registered === true, vatRate = Number(settings.vat_rate ?? PRICING.vatRate);
  const rows = await sql`
    select o.id, o.name, o.is_demo, s.status, s.pricing_version, s.custom_unit_price, s.last_invoiced_period,
      (select count(*) from public.properties p where p.org_id = o.id and p.archived_at is null)::int properties,
      (select count(*) from public.units u where u.org_id = o.id and u.archived_at is null)::int units,
      (select count(*) from public.units u where u.org_id = o.id and u.status in ('occupied', 'notice') and u.archived_at is null)::int occupied,
      (select count(*) from public.rentife_invoices i where i.org_id = o.id and i.status = 'open')::int open_count,
      (select coalesce(sum(i.amount), 0) from public.rentife_invoices i where i.org_id = o.id and i.status = 'open')::bigint open_total,
      (select coalesce(sum(i.amount), 0) from public.rentife_invoices i where i.org_id = o.id and i.status = 'paid')::bigint paid_total
    from public.organisations o left join public.subscriptions s on s.org_id = o.id
    where o.archived_at is null order by o.is_demo, o.name`;
  const next = (r: (typeof rows)[number]) => {
    // Priced at the current standard rates, as the invoice form does by default. plan = the organisation's own plan.
    const plan = isVersion(r.pricing_version) ? r.pricing_version : "v1";
    const v = PRICING.current;
    const q = quote(r.occupied, v, r.custom_unit_price != null ? Number(r.custom_unit_price) / 100 : null);
    return { v, plan, q, total: q.monthly == null ? null : invoiceAmounts(q.monthly, { vatRegistered, vatRate }).total };
  };
  const sum = rows.reduce((a, r) => a + (next(r).total ?? 0), 0);
  const unpaid = rows.reduce((a, r) => a + Number(r.open_total), 0);
  return (
    <>
      <AdminHeader email={admin.email} active="/admin/invoicing" />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
        <h1 className="text-4xl font-medium tracking-tight">Invoicing</h1>
        <p className="mt-2 max-w-3xl text-sm text-ink-600">Only occupied units (including tenants on notice) are billed. Units the landlord, a manager or the caretaker marks vacated drop out from the next invoice. Open an organisation to issue an invoice from the units you enter.</p>
        <dl className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl bg-white p-4 shadow-soft"><dt className="text-sm text-ink-600">Organisations</dt><dd className="num text-2xl font-semibold">{rows.length}</dd></div>
          <div className="rounded-2xl bg-white p-4 shadow-soft"><dt className="text-sm text-ink-600">Next month at today’s occupancy (standard rates)</dt><dd className="num text-2xl font-semibold">{ksh(sum)}</dd></div>
          <div className="rounded-2xl bg-white p-4 shadow-soft"><dt className="text-sm text-ink-600">Unpaid invoices</dt><dd className={`num text-2xl font-semibold ${unpaid ? "text-overdue" : ""}`}>{ksh(unpaid)}</dd></div>
        </dl>
        <div className="relative mt-6 overflow-x-auto rounded-2xl bg-white shadow-soft">
          <table className="w-full min-w-[960px] text-sm">
            <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-600">
              {["Organisation", "Plan status", "Properties", "Occupied / units", "Pricing", "Next invoice", "Last invoiced", "Unpaid", "Paid to date", ""].map((h, k) => <th key={k} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => {
                const n = next(r);
                return (
                  <tr key={r.id} className="border-b border-line/70">
                    <td className="px-4 py-3"><Link className="font-medium text-plum-800 underline" href={`/admin/orgs/${r.id}`}>{r.name}</Link>{r.is_demo && <span className="ml-1 text-xs text-ink-600">(demo)</span>}</td>
                    <td className="px-4">{r.status ?? "—"}</td>
                    <td className="num px-4">{r.properties}</td>
                    <td className="num px-4">{r.occupied} / {r.units}</td>
                    <td className="px-4 text-xs">{schedule(n.v).name}{n.q.custom ? " (custom)" : ""}{n.plan !== n.v ? <span className="text-ink-600"> · plan: {schedule(n.plan).name.toLowerCase()}</span> : null}<br />{n.q.rate == null ? "quote needed" : `${n.q.tier.label} · KSh ${n.q.rate}/unit`}</td>
                    <td className={`num px-4 font-medium ${n.q.needsQuote ? "text-overdue" : ""}`}>{n.total == null ? "quote needed" : ksh(n.total)}</td>
                    <td className="num px-4">{r.last_invoiced_period ?? "—"}</td>
                    <td className={`num px-4 ${r.open_count ? "text-overdue" : ""}`}>{r.open_count ? `${ksh(Number(r.open_total))} (${r.open_count})` : "—"}</td>
                    <td className="num px-4">{ksh(Number(r.paid_total))}</td>
                    <td className="px-4"><Link href={`/admin/orgs/${r.id}#invoice`} className="btn btn-outline h-8 min-h-8 px-3">Invoice</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </main>
    </>
  );
}
