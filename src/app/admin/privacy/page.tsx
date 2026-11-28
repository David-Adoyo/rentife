import type { Metadata } from "next";
import { adminDb } from "@/lib/admin/db";
import { requireAdmin } from "@/lib/admin/session";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { ConsoleForm } from "@/components/admin/ConsoleForm";
import { closePrivacyRequest, erasePrivacy, logPrivacyRequest } from "../console-actions";

export const metadata: Metadata = { title: "Data requests" };
export const dynamic = "force-dynamic";
const input = "h-9 rounded-[6px] border border-line bg-white px-2 text-sm";

/**
 * Data subject requests (masterplan §13, Kenya Data Protection Act 2019). Tenants usually ask their landlord; the
 * landlord (data controller) asks Rentife (processor). Access → download the JSON export and send it via the
 * landlord. Correction → the landlord edits the tenant in the app. Deletion → erase here, where lawful.
 */
export default async function Privacy({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const admin = await requireAdmin();
  const sql = adminDb();
  const q = ((await searchParams).q ?? "").trim();
  const found = q.length >= 3
    ? await sql`select t.id, t.full_name, t.archived_at, o.name org, right(coalesce(t.phones[1], ''), 3) last3 from public.tenants t join public.organisations o on o.id = t.org_id
        where t.full_name ilike ${"%" + q + "%"} or exists (select 1 from unnest(t.phones) p where p like ${"%" + q.replace(/\D/g, "").slice(-9)}) order by t.full_name limit 20`
    : [];
  const requests = await sql`select r.*, t.full_name, o.name org from public.privacy_requests r join public.tenants t on t.id = r.tenant_id join public.organisations o on o.id = r.org_id
    order by (r.status = 'open') desc, r.created_at desc limit 50`;
  return (
    <>
      <AdminHeader email={admin.email} active="/admin/privacy" />
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-8">
        <h1 className="text-4xl font-medium tracking-tight">Data requests</h1>
        <p className="max-w-3xl text-ink-600">Access, correction and deletion requests about tenants’ personal data. Rentife processes tenant data for the landlord, so agree each reply with the landlord. Every action here is in the audit log.</p>

        <section className="rounded-2xl bg-white p-5 shadow-soft">
          <h2 className="text-lg font-medium">Log a request</h2>
          <form className="mt-3 flex flex-wrap gap-2" method="get"><input name="q" defaultValue={q} placeholder="Tenant name or phone" className={`${input} w-64`} /><button className="btn btn-outline h-9 min-h-9">Find</button></form>
          {q && !found.length && <p className="mt-3 text-sm text-ink-600">No tenant found.</p>}
          <ul className="mt-3 divide-y divide-line text-sm">
            {found.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>{t.full_name} · {t.org}{t.last3 ? ` · ***${t.last3}` : ""}{t.archived_at ? " · archived" : ""}</span>
                <ConsoleForm action={logPrivacyRequest} submit="Log request">
                  <input type="hidden" name="tenant_id" value={t.id} />
                  <select name="kind" className={input} aria-label="Kind of request"><option value="access">Access (copy of data)</option><option value="correction">Correction</option><option value="deletion">Deletion</option></select>
                  <input name="received_via" placeholder="How it came in (e.g. landlord email)" className={`${input} w-64`} aria-label="How it came in" />
                </ConsoleForm>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl bg-white p-5 shadow-soft">
          <h2 className="text-lg font-medium">Requests</h2>
          {!requests.length && <p className="mt-2 text-sm text-ink-600">None yet.</p>}
          <ul className="mt-3 divide-y divide-line text-sm">
            {requests.map((r) => (
              <li key={r.id} className="space-y-2 py-3">
                <p><span className="font-medium capitalize">{r.kind}</span> · {r.full_name} · {r.org} · received {new Date(r.created_at).toLocaleDateString("en-GB", { timeZone: "Africa/Nairobi" })}{r.received_via ? ` via ${r.received_via}` : ""} · <span className={r.status === "open" ? "text-partial" : "text-ink-600"}>{r.status}</span></p>
                {r.outcome && <p className="text-ink-600">{r.outcome}</p>}
                {r.status === "open" && (
                  <div className="flex flex-wrap gap-4">
                    {r.kind === "access" && <a className="btn btn-outline h-9 min-h-9" href={`/admin/privacy/export/${r.id}`}>Download data (JSON)</a>}
                    {r.kind === "deletion" && (
                      <ConsoleForm action={erasePrivacy} submit="Erase personal details">
                        <input type="hidden" name="request_id" value={r.id} />
                        <input name="confirm" placeholder="Type ERASE" className={`${input} w-32`} aria-label="Type ERASE to confirm" />
                      </ConsoleForm>
                    )}
                    <ConsoleForm action={closePrivacyRequest} submit="Close">
                      <input type="hidden" name="request_id" value={r.id} />
                      <select name="status" className={input} aria-label="Outcome"><option value="completed">Completed</option><option value="refused">Refused</option></select>
                      <input name="outcome" placeholder="What was done, or why refused" className={`${input} w-72`} aria-label="What was done" />
                    </ConsoleForm>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-ink-600">Deletion keeps rent, payment and receipt records (landlords must keep financial records) and is refused while the tenant has a live tenancy or owes money. Retention period: {"{{RETENTION_YEARS}}"} (confirm with a lawyer).</p>
        </section>
      </main>
    </>
  );
}
