import type { Metadata } from "next";
import Link from "next/link";
import { adminDb } from "@/lib/admin/db";
import { requireAdmin } from "@/lib/admin/session";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { isVersion, quote } from "@/core/pricing";

export const metadata: Metadata = { title: "Organisations" };
export const dynamic = "force-dynamic";
const pill: Record<string, string> = { free: "bg-cream-100", trial: "bg-plum-100 text-plum-800", active: "bg-paid/10 text-paid", past_due: "bg-partial/15 text-[#8a5c0f]", read_only: "bg-overdue/10 text-overdue" };

/** Organisation health (masterplan §10.4): auto-match rate, failed webhooks, message failures, subscription. */
export default async function Orgs() {
  const admin = await requireAdmin();
  const sql = adminDb();
  const rows = await sql`
    select o.id, o.name, o.is_demo, o.created_at, s.status, s.trial_ends_on,
      (select count(*) from public.units u where u.org_id = o.id and u.archived_at is null)::int units,
      (select count(*) from public.units u where u.org_id = o.id and u.status in ('occupied', 'notice'))::int occupied,
      (select count(*) from public.payments p where p.org_id = o.id and p.received_at > now() - interval '30 days')::int pays,
      (select count(*) from public.payments p where p.org_id = o.id and p.received_at > now() - interval '30 days' and p.match_status = 'auto_matched')::int auto,
      (select count(*) from public.unmatched_queue q where q.org_id = o.id and q.resolved_at is null)::int queue,
      (select count(*) from public.raw_mpesa_events e join public.payment_integrations i on i.id = e.integration_id where i.org_id = o.id and not e.secret_ok and e.received_at > now() - interval '7 days')::int bad_hooks,
      (select count(*) from public.message_outbox m where m.org_id = o.id and m.status = 'failed' and m.created_at > now() - interval '7 days')::int failed_msgs,
      (select i.status from public.payment_integrations i where i.org_id = o.id) mpesa
    from public.organisations o left join public.subscriptions s on s.org_id = o.id where o.archived_at is null order by o.created_at desc`;
  // Pricing (db/031), read separately so the list still loads on a database without that migration.
  const pricing = new Map<string, { version: string; custom: number | null; scheduled: string | null }>();
  try {
    for (const p of await sql`select s.org_id, s.pricing_version, s.custom_unit_price,
        (select c.effective_period from public.pricing_changes c where c.org_id = s.org_id and c.status = 'scheduled') scheduled from public.subscriptions s`)
      pricing.set(p.org_id, { version: p.pricing_version, custom: p.custom_unit_price == null ? null : Number(p.custom_unit_price), scheduled: p.scheduled });
  } catch { /* migration 031 not applied */ }
  const priceCell = (id: string, occupied: number) => {
    const p = pricing.get(id);
    if (!p) return "—";
    const q = quote(occupied, isVersion(p.version) ? p.version : "v1", p.custom != null ? p.custom / 100 : null);
    return `${p.version === "v1" ? "Legacy" : "Standard"}${q.custom ? " (custom)" : ""} · ${q.monthly == null ? "quote needed" : `KSh ${q.monthly.toLocaleString("en-KE")}`}${p.scheduled ? ` · change ${p.scheduled}` : ""}`;
  };
  return (
    <>
      <AdminHeader email={admin.email} active="/admin/orgs" />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
        <h1 className="text-4xl font-medium tracking-tight">Organisations</h1>
        <div className="relative mt-6 overflow-x-auto rounded-2xl bg-white shadow-soft">
          <table className="w-full min-w-[1040px] text-sm">
            <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-600">
              {["Organisation", "Plan status", "Pricing / month", "Units", "Payments 30d", "Auto-match", "Waiting", "Bad webhooks 7d", "Failed SMS 7d", "M-Pesa"].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-line/70">
                  <td className="px-4 py-3"><Link className="font-medium text-plum-800 underline" href={`/admin/orgs/${r.id}`}>{r.name}</Link>{r.is_demo && <span className="ml-1 text-xs text-ink-600">(demo)</span>}</td>
                  <td className="px-4"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${pill[r.status ?? "free"]}`}>{r.status}{r.status === "trial" && r.trial_ends_on ? ` → ${String(r.trial_ends_on).slice(0, 10)}` : ""}</span></td>
                  <td className="px-4 text-xs">{priceCell(r.id, r.occupied)}</td>
                  <td className="num px-4">{r.occupied}/{r.units}</td>
                  <td className="num px-4">{r.pays}</td>
                  <td className={`num px-4 ${r.pays && r.auto / r.pays < 0.9 ? "text-[#8a5c0f]" : ""}`}>{r.pays ? `${Math.round((100 * r.auto) / r.pays)}%` : "—"}</td>
                  <td className="num px-4">{r.queue}</td>
                  <td className={`num px-4 ${r.bad_hooks ? "text-overdue" : ""}`}>{r.bad_hooks}</td>
                  <td className={`num px-4 ${r.failed_msgs ? "text-overdue" : ""}`}>{r.failed_msgs}</td>
                  <td className="px-4">{r.mpesa ?? "not connected"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </>
  );
}
