import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { appContext } from "@/lib/app/context";
import { ActionForm } from "@/components/app/ActionForm";
import { Card } from "@/components/app/ui";
import { signed } from "@/lib/storage";
import { CONDITIONS, TEMPLATES, itemsOf } from "@/lib/inspections";
import { dateKE } from "@/lib/money";
import { saveInspection } from "../../../ops-actions";

export const metadata: Metadata = { title: "Inspection" };
type Item = { key: string; room: string; item: string; condition: string; note: string; photos: string[] };
const tone: Record<string, string> = { good: "text-paid", fair: "text-[#8a5c0f]", poor: "text-overdue", missing: "text-overdue" };

export default async function Inspection({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, org } = await appContext();
  const { id } = await params;
  // inspection_board: caretakers see the unit but not the tenant (db/028); other roles also get the tenant's name.
  const { data: ins } = await supabase.from("inspection_board").select("*").eq("id", id).eq("org_id", org.id).maybeSingle();
  if (!ins) notFound();
  const { data: tl } = ins.tenant_name ? await supabase.from("tenancies").select("tenant_id").eq("id", ins.tenancy_id).maybeSingle() : { data: null };
  const ten = { id: ins.tenancy_id as string, tenant_id: (tl?.tenant_id ?? null) as string | null, name: ins.tenant_name as string | null, unit: ins.unit_code as string };
  const saved = new Map(((ins.items ?? []) as Item[]).map((i) => [i.key, i]));
  // Move-out: show the move-in condition beside each item.
  const { data: movein } = ins.kind === "move_out"
    ? await supabase.from("inspections").select("items, completed_at").eq("tenancy_id", ten.id).eq("kind", "move_in").eq("status", "completed").order("completed_at", { ascending: false }).limit(1).maybeSingle()
    : { data: null };
  const before = new Map((((movein?.items ?? []) as Item[])).map((i) => [i.key, i]));
  const items = itemsOf(ins.template);
  const photos = await signed("inspection-photos", [...saved.values(), ...before.values()].flatMap((i) => i.photos ?? []));
  const done = ins.status === "completed";
  const rooms = [...new Set(items.map((i) => i.room))];
  return (
    <div className="space-y-6">
      <div>
        {ten.tenant_id ? <Link href={`/app/tenants/${ten.tenant_id}`} className="text-sm text-ink-600 hover:text-plum-800">‹ {ten.name}</Link>
          : <Link href="/app" className="text-sm text-ink-600 hover:text-plum-800">‹ Home</Link>}
        <h1 className="mt-2 text-3xl font-medium tracking-tight">{ins.kind === "move_in" ? "Move-in" : ins.kind === "move_out" ? "Move-out" : "Routine"} inspection · {ten.unit}</h1>
        <p className="mt-1 text-ink-600">{TEMPLATES[ins.template]?.label} checklist{ins.scheduled_for ? ` · scheduled ${dateKE(ins.scheduled_for)}` : ""}{done ? ` · completed ${dateKE(ins.completed_at)}` : ""}{ins.tenant_ack_at ? ` · tenant acknowledged ${dateKE(ins.tenant_ack_at)}` : done ? " · waiting for the tenant to acknowledge" : ""}</p>
        {ins.kind === "move_out" && !movein && <p className="mt-2 text-sm text-[#8a5c0f]">No completed move-in inspection to compare with.</p>}
      </div>
      <ActionForm action={saveInspection} submit={done ? "Completed" : "Save progress"} resetOnSuccess={false} className="space-y-6" submitClass={done ? "hidden" : "btn btn-outline"}>
        <input type="hidden" name="inspection_id" value={ins.id} /><input type="hidden" name="tenancy_id" value={ten.id} />
        {rooms.map((room) => (
          <Card key={room}>
            <h2 className="text-lg font-medium">{room}</h2>
            <ul className="mt-3 divide-y divide-line">
              {items.filter((i) => i.room === room).map((i) => {
                const s = saved.get(i.key), b = before.get(i.key);
                return (
                  <li key={i.key} className="grid gap-2 py-3 sm:grid-cols-[1fr_9rem_1.2fr_auto] sm:items-center">
                    <input type="hidden" name="key" value={i.key} /><input type="hidden" name={`room_${i.key}`} value={i.room} /><input type="hidden" name={`item_${i.key}`} value={i.item} />
                    {(s?.photos ?? []).map((p) => <input key={p} type="hidden" name={`photos_${i.key}`} value={p} />)}
                    <span className="text-sm font-medium">{i.item}{b && <span className={`block text-xs font-normal ${tone[b.condition]}`}>At move-in: {b.condition}{b.note ? ` (${b.note})` : ""}</span>}</span>
                    <select name={`cond_${i.key}`} defaultValue={s?.condition ?? "good"} disabled={done} aria-label={`${i.item} condition`} className="h-10 rounded-[6px] border border-line bg-white px-2 text-sm">
                      {CONDITIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                    <input name={`note_${i.key}`} defaultValue={s?.note ?? ""} disabled={done} placeholder="Note" aria-label={`${i.item} note`} className="h-10 rounded-[6px] border border-line px-2 text-sm" />
                    <span className="flex items-center gap-2">
                      {[...(b?.photos ?? []).map((p) => ({ p, t: "before" })), ...(s?.photos ?? []).map((p) => ({ p, t: "now" }))].map(({ p, t }) => photos[p] &&
                        <a key={p} href={photos[p]} target="_blank" rel="noopener" className="relative"><img src={photos[p]} alt={`${i.item} ${t}`} className="h-10 w-10 rounded object-cover" /><span className="absolute -bottom-1 left-0 rounded bg-plum-800 px-1 text-[9px] text-white">{t}</span></a>)}
                      {!done && <input name={`photo_${i.key}`} type="file" accept="image/*" capture="environment" aria-label={`${i.item} photo`} className="w-28 text-xs" />}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Card>
        ))}
        {!done && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="complete" value="1" className="accent-plum-800" /> Inspection finished: send the report to the tenant to acknowledge</label>}
      </ActionForm>
    </div>
  );
}
