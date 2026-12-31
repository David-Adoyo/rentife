import type { Metadata } from "next";
import { adminDb } from "@/lib/admin/db";
import { requireAdmin } from "@/lib/admin/session";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { ConsoleForm } from "@/components/admin/ConsoleForm";
import { replayEvent } from "../console-actions";

export const metadata: Metadata = { title: "Webhooks" };
export const dynamic = "force-dynamic";

/** Webhook health and replay (masterplan §10.4, §13): rejected callbacks and confirmations that never became payments. */
export default async function Webhooks() {
  const admin = await requireAdmin();
  const sql = adminDb();
  const rejected = await sql`select e.id, e.kind, e.received_at, e.source_ip, e.payload->>'TransID' ref, o.name from public.raw_mpesa_events e left join public.organisations o on o.id = e.org_id
    where not e.secret_ok order by e.id desc limit 30`;
  const orphans = await sql`select e.id, e.received_at, e.payload->>'TransID' ref, e.payload->>'TransAmount' amount, o.name from public.raw_mpesa_events e join public.organisations o on o.id = e.org_id
    where e.kind = 'c2b_confirmation' and e.secret_ok and not exists (select 1 from public.payments p where p.org_id = e.org_id and p.provider_ref = upper(e.payload->>'TransID'))
    order by e.id desc limit 30`;
  const [counts] = await sql`select count(*) filter (where received_at > now() - interval '24 hours')::int as day, count(*) filter (where not secret_ok and received_at > now() - interval '24 hours')::int as bad from public.raw_mpesa_events`;
  return (
    <>
      <AdminHeader email={admin.email} active="/admin/webhooks" />
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-8">
        <h1 className="text-4xl font-medium tracking-tight">Webhooks</h1>
        <p className="text-ink-600">{counts.day} callbacks in the last 24 hours, {counts.bad} rejected (wrong secret or unknown integration).</p>
        <section className="rounded-2xl bg-white p-5 shadow-soft">
          <h2 className="text-lg font-medium">Confirmations without a payment</h2>
          <p className="text-sm text-ink-600">Stored from Safaricom but never recorded as a payment (for example a crash mid-request). Replaying is safe: duplicates are ignored.</p>
          <ul className="mt-3 divide-y divide-line text-sm">
            {orphans.map((e) => <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><span className="num">#{e.id} · {e.name} · {e.ref} · KSh {e.amount} · {new Date(e.received_at).toLocaleString("en-GB", { timeZone: "Africa/Nairobi" })}</span>
              <ConsoleForm action={replayEvent} submit="Replay"><input type="hidden" name="event_id" value={e.id} /></ConsoleForm></li>)}
            {!orphans.length && <li className="py-2 text-paid">None. Every confirmation became a payment.</li>}
          </ul>
        </section>
        <section className="rounded-2xl bg-white p-5 shadow-soft">
          <h2 className="text-lg font-medium">Rejected callbacks</h2>
          <ul className="mt-3 divide-y divide-line text-sm">{rejected.map((e) => <li key={e.id} className="num py-2">#{e.id} · {e.kind} · {e.name ?? "unknown integration"} · {e.ref ?? ""} · from {e.source_ip ?? "?"} · {new Date(e.received_at).toLocaleString("en-GB", { timeZone: "Africa/Nairobi" })}</li>)}</ul>
        </section>
      </main>
    </>
  );
}
