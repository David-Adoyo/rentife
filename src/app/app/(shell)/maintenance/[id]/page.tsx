import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { appContext } from "@/lib/app/context";
import { ActionForm } from "@/components/app/ActionForm";
import { Card, Field, input } from "@/components/app/ui";
import { ksh } from "@/lib/money";
import { signed } from "@/lib/storage";
import { updateTicket } from "../../../ops-actions";

export const metadata: Metadata = { title: "Repair" };
const STATUSES = [["new", "New"], ["assigned", "Assigned"], ["in_progress", "In progress"], ["awaiting_tenant", "Waiting for tenant"], ["done", "Done"], ["cancelled", "Cancelled"]] as const;
const when = (d: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(d));

export default async function Ticket({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, org, can } = await appContext();
  const { id } = await params;
  const { data: k } = await supabase.from("tickets").select("*, units(unit_code, label), tenancies(tenants(full_name, phones))").eq("id", id).eq("org_id", org.id).maybeSingle();
  if (!k) notFound();
  const [{ data: events }, { data: vendors }, { data: team }] = await Promise.all([
    supabase.from("ticket_events").select("id, kind, from_status, to_status, note, by_tenant, at").eq("ticket_id", id).order("at"),
    supabase.from("vendors").select("id, name, trade").eq("org_id", org.id),
    supabase.from("memberships").select("user_id, role, profiles(full_name)").eq("org_id", org.id).in("role", ["owner", "manager", "caretaker"]),
  ]);
  const photos = await signed("ticket-photos", [...(k.photo_paths ?? []), ...(k.after_photo_paths ?? [])]);
  const tenant = (k.tenancies as unknown as { tenants: { full_name: string; phones: string[] } } | null)?.tenants;
  const unit = k.units as unknown as { unit_code: string; label: string } | null;
  return (
    <div className="space-y-6">
      <div>
        <Link href="/app/maintenance" className="text-sm text-ink-600 hover:text-plum-800">‹ Maintenance</Link>
        <h1 className="mt-2 text-3xl font-medium tracking-tight">#{k.number} {k.title}</h1>
        <p className="mt-1 text-ink-600">{unit?.unit_code} · {STATUSES.find((s) => s[0] === k.status)?.[1]}{tenant ? ` · ${tenant.full_name} ${tenant.phones?.[0] ?? ""}` : ""}</p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="min-w-0 space-y-6">
          <Card>
            {k.description && <p className="whitespace-pre-wrap">{k.description}</p>}
            <div className="mt-3 flex flex-wrap gap-3">
              {(k.photo_paths ?? []).map((p: string) => photos[p] && <a key={p} href={photos[p]} target="_blank" rel="noopener"><img src={photos[p]} alt="Reported problem" className="h-28 w-28 rounded-xl object-cover" /></a>)}
              {(k.after_photo_paths ?? []).map((p: string) => photos[p] && <a key={p} href={photos[p]} target="_blank" rel="noopener" className="relative"><img src={photos[p]} alt="After the repair" className="h-28 w-28 rounded-xl object-cover ring-2 ring-paid" /><span className="absolute bottom-1 left-1 rounded bg-paid px-1.5 text-[10px] text-white">after</span></a>)}
            </div>
            {k.cost != null && <p className="mt-3 text-sm">Cost: <b className="num">{ksh(k.cost)}</b></p>}
          </Card>
          <Card>
            <h2 className="text-lg font-medium">History</h2>
            <ol className="mt-3 space-y-2 text-sm">
              {(events ?? []).map((e) => (
                <li key={e.id} className="flex gap-3"><span className="num w-28 shrink-0 text-ink-600">{when(e.at)}</span>
                  <span>{e.kind === "status" ? `Status: ${e.from_status?.replace("_", " ")} → ${e.to_status?.replace("_", " ")}` : e.kind === "tenant_confirmed" ? "Tenant confirmed the fix" : e.kind === "tenant_reopened" ? "Tenant reopened it" : e.kind.replace("_", " ")}{e.note ? `: ${e.note}` : ""}{e.by_tenant ? " (tenant)" : ""}</span></li>
              ))}
            </ol>
          </Card>
        </div>
        <Card className="h-fit">
          <h2 className="text-lg font-medium">Update</h2>
          <ActionForm action={updateTicket} submit="Save" className="mt-4 space-y-3">
            <input type="hidden" name="ticket_id" value={k.id} />
            <Field label="Status" htmlFor="status"><select id="status" name="status" defaultValue={k.status} className={input}>{STATUSES.filter(([s]) => can.edit || s !== "cancelled").map(([s, l]) => <option key={s} value={s}>{l}</option>)}</select></Field>
            {can.edit && (
              <Field label="Assign to" htmlFor="assign"><select id="assign" name="assign" defaultValue="" className={input}>
                <option value="">(no change)</option>
                <optgroup label="Team">{(team ?? []).map((m) => <option key={m.user_id} value={`u:${m.user_id}`}>{(m.profiles as unknown as { full_name: string } | null)?.full_name ?? m.role} ({m.role})</option>)}</optgroup>
                <optgroup label="Vendors">{(vendors ?? []).map((v) => <option key={v.id} value={`v:${v.id}`}>{v.name} · {v.trade}</option>)}</optgroup>
              </select></Field>
            )}
            {can.edit && <Field label="Cost (KSh)" htmlFor="cost" hint="Recorded as an expense for owner statements (Stage 10)."><input id="cost" name="cost" inputMode="numeric" className={input} /></Field>}
            <Field label="“After” photo" htmlFor="after_photo" hint="Needed before marking it done."><input id="after_photo" name="after_photo" type="file" accept="image/*" capture="environment" className="mt-2 block w-full max-w-full text-sm" /></Field>
            <Field label="Note" htmlFor="note"><textarea id="note" name="note" rows={2} className={`${input} h-auto py-2`} /></Field>
          </ActionForm>
        </Card>
      </div>
    </div>
  );
}
