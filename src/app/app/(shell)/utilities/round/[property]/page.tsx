import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { appContext } from "@/lib/app/context";
import { MeterRound } from "@/components/app/MeterRound";
import { meterAiEnabled } from "@/lib/ai/meter";
import { todayKE } from "@/core/billing";

export const metadata: Metadata = { title: "Meter round" };

export default async function Round({ params, searchParams }: { params: Promise<{ property: string }>; searchParams: Promise<{ type?: string; period?: string }> }) {
  const { supabase } = await appContext();
  const { property } = await params;
  const sp = await searchParams;
  const type = sp.type === "electricity" ? "electricity" : "water";
  const period = /^\d{4}-\d{2}$/.test(sp.period ?? "") ? sp.period! : todayKE().slice(0, 7);
  const { data: prop } = await supabase.from("properties").select("id, name").eq("id", property).maybeSingle();
  if (!prop) notFound();
  const [{ data: units }, { data: readings }] = await Promise.all([
    supabase.from("unit_board").select("id, label, unit_code, status").eq("property_id", property),
    supabase.from("meter_readings").select("unit_id, period, reading, status, flag_reason").eq("meter_type", type).in("status", ["draft", "flagged", "confirmed"]).order("period", { ascending: false }),
  ]);
  const list = (units ?? []).filter((u) => u.status !== "vacant").sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true })).map((u) => {
    const mine = (readings ?? []).filter((r) => r.unit_id === u.id);
    const now = mine.find((r) => r.period === period);
    const last = mine.find((r) => r.period < period);
    return { id: u.id, label: u.label, code: u.unit_code, last: last ? Number(last.reading) : null,
      done: now ? { reading: Number(now.reading), status: now.status, flag: now.flag_reason } : null };
  });
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div>
        <Link href="/app/utilities" className="text-sm text-ink-600 hover:text-plum-800">‹ Utilities</Link>
        <h1 className="mt-2 text-2xl font-medium">{type === "water" ? "Water" : "Electricity"} round · {prop.name}</h1>
        <p className="text-sm text-ink-600">{new Date(`${period}-01`).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}. Occupied units, in order. Works without signal.</p>
        <p className="mt-1 text-sm"><Link href={`?type=${type === "water" ? "electricity" : "water"}&period=${period}`} className="text-plum-800 underline">Switch to {type === "water" ? "electricity" : "water"}</Link></p>
      </div>
      {list.length ? <MeterRound units={list} meterType={type} period={period} ai={meterAiEnabled()} /> : <p className="text-ink-600">No occupied units here.</p>}
    </div>
  );
}
