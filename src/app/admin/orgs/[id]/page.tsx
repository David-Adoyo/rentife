import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminDb, audit } from "@/lib/admin/db";
import { requireAdmin } from "@/lib/admin/session";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { ConsoleForm } from "@/components/admin/ConsoleForm";
import { subscriptionAction } from "../../console-actions";

export const metadata: Metadata = { title: "Organisation" };
export const dynamic = "force-dynamic";
const ksh = (c: number) => `KSh ${(Number(c) / 100).toLocaleString("en-KE", { maximumFractionDigits: 0 })}`;
const input = "h-9 rounded-[6px] border border-line bg-white px-2 text-sm";

export default async function OrgDetail({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const sql = adminDb();
  const [o] = await sql`select o.*, s.status, s.trial_ends_on, s.first_match_at, s.read_only_since from public.organisations o left join public.subscriptions s on s.org_id = o.id where o.id = ${id}`;
  if (!o) notFound();
  const invoices = await sql`select id, number, period, units, amount, due_date, status, paid_at, method, reference from public.rentife_invoices where org_id = ${id} order by issued_on desc`;
  const team = await sql`select m.role, p.full_name, p.email from public.memberships m left join public.profiles p on p.user_id = m.user_id where m.org_id = ${id} order by m.role`;
  // Support view: only while the owner has granted access; every view is logged.
  const support = o.support_access_until && new Date(o.support_access_until) > new Date();
  type View = { properties: number; tenancies: number; payments: { provider_ref: string; amount: number; match_status: string; paid_at: Date }[] };
  let view: View | null = null;
  if (support) {
    const [c] = await sql`select (select count(*) from public.properties where org_id = ${id})::int properties, (select count(*) from public.tenancies where org_id = ${id} and status <> 'ended')::int tenancies`;
    const payments = await sql`select provider_ref, amount, match_status, paid_at from public.payments where org_id = ${id} order by paid_at desc limit 10`;
    view = { properties: Number(c.properties), tenancies: Number(c.tenancies), payments: payments as unknown as View["payments"] };
    await audit(admin.id, "support_view", "organisation", id, { until: o.support_access_until });
  }
  return (
    <>
      <AdminHeader email={admin.email} active="/admin/orgs" />
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-8">
        <Link href="/admin/orgs" className="text-sm text-ink-600">‹ Organisations</Link>
        <h1 className="text-3xl font-medium tracking-tight">{o.name}</h1>
        <section className="rounded-2xl bg-white p-5 shadow-soft">
          <h2 className="text-lg font-medium">Subscription: {o.status}</h2>
          <p className="text-sm text-ink-600">{o.first_match_at ? `First matched payment ${new Date(o.first_match_at).toDateString()}. ` : "No matched payment yet (free). "}{o.trial_ends_on ? `Trial ends ${String(o.trial_ends_on).slice(0, 10)}. ` : ""}{o.read_only_since ? `Read-only since ${new Date(o.read_only_since).toDateString()}.` : ""}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <ConsoleForm action={subscriptionAction} submit="Extend trial"><input type="hidden" name="org_id" value={id} /><input type="hidden" name="what" value="extend_trial" />
              <input name="days" defaultValue="14" aria-label="Days" className={`${input} w-16`} /></ConsoleForm>
            {["past_due", "read_only"].includes(o.status) && <ConsoleForm action={subscriptionAction} submit="Restore (active)"><input type="hidden" name="org_id" value={id} /><input type="hidden" name="what" value="restore" /></ConsoleForm>}
          </div>
          <ul className="mt-4 divide-y divide-line text-sm">
            {invoices.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="num">{i.number} · {i.period} · {i.units} units · {ksh(i.amount)} · {i.status === "paid" ? `paid (${i.method}${i.reference ? ` ${i.reference}` : ""})` : `due ${String(i.due_date).slice(0, 10)}`}</span>
                {i.status === "open" && <ConsoleForm action={subscriptionAction} submit="Mark paid"><input type="hidden" name="org_id" value={id} /><input type="hidden" name="what" value="invoice_paid" />
                  <input type="hidden" name="invoice_id" value={i.id} /><input name="reference" required placeholder="Reference" aria-label="Payment reference" className={`${input} w-36`} /></ConsoleForm>}
              </li>
            ))}
            {!invoices.length && <li className="py-2 text-ink-600">No invoices yet.</li>}
          </ul>
        </section>
        <section className="rounded-2xl bg-white p-5 shadow-soft">
          <h2 className="text-lg font-medium">Team</h2>
          <ul className="mt-2 text-sm">{team.map((m, k) => <li key={k}>{m.full_name ?? "—"} · {m.role} · {m.email ?? ""}</li>)}</ul>
        </section>
        <section className="rounded-2xl bg-white p-5 shadow-soft">
          <h2 className="text-lg font-medium">Support view</h2>
          {!view ? <p className="text-sm text-ink-600">Not available: the owner hasn’t allowed support access (Plan page in their app). Access is time-limited and every view is logged.</p> : (
            <div className="text-sm">
              <p className="text-ink-600">Allowed until {new Date(o.support_access_until).toLocaleString("en-GB", { timeZone: "Africa/Nairobi" })}. This view was logged.</p>
              <p className="mt-2">{view.properties} properties · {view.tenancies} current tenancies</p>
              <ul className="mt-2 text-ink-600">{view.payments.map((p) => <li key={p.provider_ref} className="num">{new Date(p.paid_at).toDateString()} · {p.provider_ref} · {ksh(p.amount)} · {p.match_status}</li>)}</ul>
            </div>
          )}
        </section>
      </main>
    </>
  );
}
