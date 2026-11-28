import type { Metadata } from "next";
import Link from "next/link";
import { appContext } from "@/lib/app/context";
import { ActionForm } from "@/components/app/ActionForm";
import { Card, Empty, Field, PageHeader, input } from "@/components/app/ui";
import { ksh } from "@/lib/money";
import { signed } from "@/lib/storage";
import { addMonths, label, todayKE } from "@/core/billing";
import { confirmAllClean, confirmReading, rejectReading, setTariff } from "../../ops-actions";

export const metadata: Metadata = { title: "Utilities" };
const STATUS: Record<string, [string, string]> = { draft: ["To confirm", "bg-cream-100 text-ink-700"], flagged: ["Check this", "bg-partial/15 text-[#8a5c0f]"], confirmed: ["Billed", "bg-paid/10 text-paid"], rejected: ["Rejected", "bg-vacant/15 text-[#5f5d55]"] };

export default async function Utilities({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const { supabase, org, can } = await appContext();
  const sp = await searchParams;
  const period = /^\d{4}-\d{2}$/.test(sp.period ?? "") ? sp.period! : todayKE().slice(0, 7);
  const [{ data: props }, { data: readings }, { data: tariffs }] = await Promise.all([
    supabase.from("properties").select("id, name").eq("org_id", org.id).is("archived_at", null).order("name"),
    supabase.from("meter_readings").select("id, unit_id, meter_type, reading, previous, consumption, status, flag_reason, photo_path, extracted_value, extraction_confidence, units(unit_code, label, property_id)")
      .eq("org_id", org.id).eq("period", period).order("status").limit(500),
    can.edit ? supabase.from("tariffs").select("property_id, meter_type, rate_per_unit, fixed_fee, spike_pct, effective_from").eq("org_id", org.id).order("effective_from", { ascending: false }) : Promise.resolve({ data: [] }),
  ]);
  const photos = await signed("meter-photos", (readings ?? []).map((r) => r.photo_path));
  const propName = new Map((props ?? []).map((p) => [p.id, p.name]));
  const tariffFor = (p: string, t: string) => (tariffs ?? []).find((x) => x.property_id === p && x.meter_type === t);
  const drafts = (readings ?? []).filter((r) => r.status === "draft").length;

  return (
    <div className="space-y-8">
      <PageHeader eyebrow={org.name} title="Utilities">
        <nav aria-label="Month" className="flex gap-2 text-sm">
          <Link className="btn btn-outline h-10" href={`?period=${addMonths(period, -1)}`}>‹ {label(addMonths(period, -1))}</Link>
          <Link className="btn btn-outline h-10" href={`?period=${addMonths(period, 1)}`}>{label(addMonths(period, 1))} ›</Link>
        </nav>
      </PageHeader>

      <section aria-label="Meter rounds" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(props ?? []).map((p) => {
          const mine = (readings ?? []).filter((r) => (r.units as unknown as { property_id: string }).property_id === p.id);
          return (
            <Card key={p.id}>
              <h2 className="font-medium">{p.name}</h2>
              <p className="mt-1 text-sm text-ink-600">{label(period)}: {mine.filter((r) => r.meter_type === "water").length} water, {mine.filter((r) => r.meter_type === "electricity").length} electricity readings</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href={`/app/utilities/round/${p.id}?type=water&period=${period}`} className="btn btn-primary h-10 min-h-10">Water round</Link>
                <Link href={`/app/utilities/round/${p.id}?type=electricity&period=${period}`} className="btn btn-outline h-10 min-h-10">Electricity</Link>
              </div>
              {can.edit && (["water", "electricity"] as const).map((t) => { const tf = tariffFor(p.id, t); return tf ? <p key={t} className="mt-2 text-xs text-ink-600">{t === "water" ? "Water" : "Power"}: {ksh(tf.rate_per_unit)}/unit{tf.fixed_fee ? ` + ${ksh(tf.fixed_fee)}` : ""} · flag above +{tf.spike_pct}%</p> : null; })}
            </Card>
          );
        })}
      </section>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-medium">Readings for {label(period)}</h2>
          {can.edit && drafts > 0 && <ActionForm action={confirmAllClean} submit={`Confirm and bill ${drafts} unflagged`} submitClass="btn btn-primary h-10 min-h-10"><input type="hidden" name="period" value={period} /></ActionForm>}
        </div>
        {!readings?.length ? <div className="mt-4"><Empty title="No readings yet" text="Start a meter round: the caretaker photographs each meter, and readings appear here for you to confirm." /></div> : (
          <ul className="mt-4 divide-y divide-line">
            {readings.map((r) => {
              const u = r.units as unknown as { unit_code: string; label: string; property_id: string };
              const [st, cls] = STATUS[r.status] ?? [r.status, ""];
              return (
                <li key={r.id} className="flex flex-wrap items-start gap-4 py-3 text-sm sm:flex-nowrap">
                  {r.photo_path && photos[r.photo_path] ? <a href={photos[r.photo_path]} target="_blank" rel="noopener" className="shrink-0"><img src={photos[r.photo_path]} alt={`Meter photo for ${u.unit_code}`} className="h-16 w-16 rounded-lg object-cover" /></a> : <span className="h-16 w-16 shrink-0 rounded-lg bg-cream-100" aria-hidden />}
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium"><span className="num">{u.unit_code}</span> · {r.meter_type} · {propName.get(u.property_id)}</span>
                    <span className="num block text-ink-600">{r.previous ?? "—"} → {r.reading}{r.consumption != null ? ` = ${r.consumption} units` : ""}{r.extracted_value != null ? ` · photo read ${r.extracted_value} (${Math.round(Number(r.extraction_confidence) * 100)}% sure)` : ""}</span>
                    {r.flag_reason && <span className="block text-[#8a5c0f]">{r.flag_reason}</span>}
                  </span>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{st}</span>
                  {can.edit && ["draft", "flagged"].includes(r.status) && (
                    <span className="flex shrink-0 flex-wrap gap-2">
                      <ActionForm action={confirmReading} submit="Confirm" submitClass="btn btn-outline h-9 min-h-9" className="flex items-end gap-2">
                        <input type="hidden" name="reading_id" value={r.id} />
                        {r.status === "flagged" && <input name="consumption" inputMode="decimal" aria-label="Units to bill (optional)" placeholder="units" className={`${input} mt-0 h-9 w-20`} />}
                      </ActionForm>
                      <ActionForm action={rejectReading} submit="Re-read" submitClass="btn btn-outline h-9 min-h-9"><input type="hidden" name="reading_id" value={r.id} /></ActionForm>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {can.edit && (
        <Card>
          <h2 className="text-lg font-medium">Tariffs</h2>
          <p className="mt-1 text-sm text-ink-600">What tenants pay per unit used, plus any fixed monthly fee. Readings more than the set percentage above a unit’s 3-month average are flagged for you before billing.</p>
          <ActionForm action={setTariff} submit="Save tariff" className="mt-4 grid gap-3 sm:grid-cols-5 sm:items-end">
            <Field label="Property" htmlFor="tp"><select id="tp" name="property_id" className={input}>{(props ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
            <Field label="Meter" htmlFor="tt"><select id="tt" name="meter_type" className={input}><option value="water">Water</option><option value="electricity">Electricity</option></select></Field>
            <Field label="KSh per unit" htmlFor="tr"><input id="tr" name="rate" inputMode="decimal" required className={input} /></Field>
            <Field label="Fixed fee (KSh)" htmlFor="tfx"><input id="tfx" name="fixed" inputMode="numeric" placeholder="0" className={input} /></Field>
            <Field label="Flag above (%)" htmlFor="ts"><input id="ts" name="spike" inputMode="numeric" defaultValue="50" className={input} /></Field>
          </ActionForm>
        </Card>
      )}
    </div>
  );
}
