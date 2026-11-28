import type { Metadata } from "next";
import Link from "next/link";
import { appContext } from "@/lib/app/context";
import { ActionForm } from "@/components/app/ActionForm";
import { Card, Field, PageHeader, input } from "@/components/app/ui";
import { addVendor, createTicket } from "../../ops-actions";

export const metadata: Metadata = { title: "Maintenance" };
const COLUMNS = [
  { key: "new", label: "New" }, { key: "assigned", label: "Assigned" }, { key: "in_progress", label: "In progress" },
  { key: "awaiting_tenant", label: "Waiting for tenant" }, { key: "done", label: "Done" },
] as const;
const ago = (d: string) => { const h = (Date.now() - new Date(d).getTime()) / 3600e3; return h < 1 ? "just now" : h < 24 ? `${Math.floor(h)} h ago` : `${Math.floor(h / 24)} d ago`; };

export default async function Maintenance() {
  const { supabase, org, can } = await appContext();
  const [{ data: tickets }, { data: units }, { data: vendors }] = await Promise.all([
    supabase.from("tickets").select("id, number, title, status, priority, source, created_at, closed_at, tenant_confirmed_at, reopened_count, cost, units(unit_code)").eq("org_id", org.id)
      .neq("status", "cancelled").order("created_at", { ascending: false }).limit(300),
    supabase.from("unit_board").select("id, unit_code, property_name").eq("org_id", org.id).order("unit_code"),
    supabase.from("vendors").select("id, name, trade, phone").eq("org_id", org.id).order("name"),
  ]);
  const recentDone = (k: { status: string; closed_at: string | null }) => k.status !== "done" || (k.closed_at && Date.now() - new Date(k.closed_at).getTime() < 30 * 864e5);
  return (
    <div className="space-y-8">
      <PageHeader eyebrow={org.name} title="Maintenance" />
      <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        <div className="grid min-w-[920px] grid-cols-5 gap-3">
          {COLUMNS.map((c) => {
            const list = (tickets ?? []).filter((k) => k.status === c.key && recentDone(k));
            return (
              <section key={c.key} aria-label={c.label} className="rounded-2xl bg-white/60 p-3">
                <h2 className="flex justify-between px-1 text-sm font-semibold">{c.label} <span className="text-ink-600">{list.length}</span></h2>
                <ul className="mt-2 space-y-2">
                  {list.map((k) => (
                    <li key={k.id}>
                      <Link href={`/app/maintenance/${k.id}`} className="block rounded-xl bg-white p-3 text-sm shadow-soft hover:ring-2 hover:ring-plum-200">
                        <span className="flex justify-between gap-2 text-xs text-ink-600"><span className="num">#{k.number} · {(k.units as unknown as { unit_code: string } | null)?.unit_code}</span><span>{ago(k.created_at)}</span></span>
                        <span className="mt-1 block font-medium">{k.title}</span>
                        <span className="mt-1 flex flex-wrap gap-1 text-[11px]">
                          {k.priority === "urgent" && <span className="rounded-full bg-overdue/10 px-2 text-overdue">Urgent</span>}
                          <span className="rounded-full bg-cream-100 px-2">{k.source}</span>
                          {k.reopened_count > 0 && <span className="rounded-full bg-partial/15 px-2">reopened</span>}
                          {k.tenant_confirmed_at && <span className="rounded-full bg-paid/10 px-2 text-paid">tenant confirmed</span>}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-lg font-medium">Log a repair</h2>
          <ActionForm action={createTicket} submit="Create ticket" className="mt-4 space-y-3">
            <Field label="Unit" htmlFor="unit_id"><select id="unit_id" name="unit_id" required className={input}>{(units ?? []).map((u) => <option key={u.id} value={u.id}>{u.unit_code} · {u.property_name}</option>)}</select></Field>
            <Field label="What’s wrong" htmlFor="title"><input id="title" name="title" required maxLength={120} className={input} /></Field>
            <Field label="Details" htmlFor="text"><textarea id="text" name="text" rows={2} className={`${input} h-auto py-2`} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Priority" htmlFor="priority"><select id="priority" name="priority" className={input}><option value="normal">Normal</option><option value="urgent">Urgent</option><option value="low">Low</option></select></Field>
              <Field label="Photo" htmlFor="photo"><input id="photo" name="photo" type="file" accept="image/*" capture="environment" className="mt-2 block w-full max-w-full text-sm" /></Field>
            </div>
          </ActionForm>
        </Card>
        <Card>
          <h2 className="text-lg font-medium">Vendors</h2>
          <ul className="mt-2 divide-y divide-line text-sm">{(vendors ?? []).map((v) => <li key={v.id} className="py-2">{v.name} <span className="text-ink-600">· {v.trade}{v.phone ? ` · ${v.phone}` : ""}</span></li>)}</ul>
          {can.edit && (
            <ActionForm action={addVendor} submit="Add vendor" className="mt-4 grid gap-3 sm:grid-cols-3 sm:items-end">
              <Field label="Name" htmlFor="vn"><input id="vn" name="name" required className={input} /></Field>
              <Field label="Trade" htmlFor="vt"><input id="vt" name="trade" placeholder="Plumber" className={input} /></Field>
              <Field label="Phone" htmlFor="vp"><input id="vp" name="phone" type="tel" className={input} /></Field>
            </ActionForm>
          )}
        </Card>
      </div>
    </div>
  );
}
