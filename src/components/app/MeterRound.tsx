"use client";

import { useEffect, useState } from "react";
import { CheckCircle, CloudArrowUp, WarningCircle } from "@phosphor-icons/react";

export type RoundUnit = { id: string; label: string; code: string; last: number | null; done: { reading: number; status: string; flag: string | null } | null };
type Queued = { unit_id: string; meter_type: string; period: string; reading: string; at: number };
const KEY = "rentife-meter-queue";
const load = (): Queued[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; } };
const save = (q: Queued[]) => { try { localStorage.setItem(KEY, JSON.stringify(q)); } catch { /* full: keep in memory */ } };

async function send(q: Queued) {
  const f = new FormData();
  f.set("unit_id", q.unit_id); f.set("meter_type", q.meter_type); f.set("period", q.period); f.set("reading", q.reading);
  const res = await fetch("/api/app/readings", { method: "POST", body: f });
  return { ok: res.ok, body: await res.json().catch(() => ({})) };
}

/**
 * Meter round (masterplan §7.8, §10.2): units in walking order; the caretaker types each meter's reading and
 * sees the units used against last month before saving. Works offline: readings wait on the phone and send when back online.
 */
export function MeterRound({ units, meterType, period }: { units: RoundUnit[]; meterType: string; period: string }) {
  const [state, setState] = useState<Record<string, { status: string; msg: string; reading?: string }>>(
    Object.fromEntries(units.filter((u) => u.done).map((u) => [u.id, { status: u.done!.status === "flagged" ? "flagged" : "saved", msg: u.done!.flag ?? "Saved", reading: String(u.done!.reading) }])));
  const [queued, setQueued] = useState(0);
  const [online, setOnline] = useState(true);
  const [typed, setTyped] = useState<Record<string, string>>({});

  const flush = async () => {
    let q = load();
    for (const item of [...q]) {
      try {
        const r = await send(item);
        if (!r.ok && r.body?.error && !/Sign in/.test(r.body.error)) setState((s) => ({ ...s, [item.unit_id]: { status: "error", msg: r.body.error } }));
        else if (r.ok && r.body?.ok) setState((s) => ({ ...s, [item.unit_id]: { status: r.body.flag ? "flagged" : "saved", msg: r.body.flag ?? "Saved", reading: String(r.body.reading) } }));
        else continue;
        q = q.filter((x) => x !== item && !(x.unit_id === item.unit_id && x.at === item.at)); save(q);
      } catch { break; } // still offline
    }
    setQueued(load().length);
  };
  useEffect(() => {
    setOnline(navigator.onLine); setQueued(load().length);
    const on = () => { setOnline(true); flush(); }, off = () => setOnline(false);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    if (navigator.onLine) flush();
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(u: RoundUnit, form: HTMLFormElement) {
    const reading = String(new FormData(form).get("reading") ?? "").replace(/[,\s]/g, "");
    if (!/^\d+(\.\d{1,2})?$/.test(reading)) { setState((s) => ({ ...s, [u.id]: { status: "error", msg: "Type the reading as a number, like 12345 or 12345.5" } })); return; }
    setState((s) => ({ ...s, [u.id]: { status: "busy", msg: "Saving…" } }));
    const item: Queued = { unit_id: u.id, meter_type: meterType, period, reading, at: Date.now() };
    if (!navigator.onLine) {
      save([...load(), item]); setQueued(load().length);
      setState((s) => ({ ...s, [u.id]: { status: "queued", msg: "No signal: saved on this phone, sends when you’re back online." } })); return;
    }
    try {
      const r = await send(item);
      if (r.ok && r.body?.ok) setState((s) => ({ ...s, [u.id]: { status: r.body.flag ? "flagged" : "saved", msg: r.body.flag ?? "Saved", reading: String(r.body.reading) } }));
      else setState((s) => ({ ...s, [u.id]: { status: "error", msg: r.body?.error ?? "Didn’t save. Try again." } }));
    } catch {
      save([...load(), item]); setQueued(load().length);
      setState((s) => ({ ...s, [u.id]: { status: "queued", msg: "Connection dropped: saved on this phone, sends automatically." } }));
    }
  }

  const unitWord = meterType === "electricity" ? "Electricity" : "Water";
  const done = units.filter((u) => ["saved", "flagged"].includes(state[u.id]?.status ?? "")).length;
  return (
    <div className="space-y-4">
      <div className="sticky top-0 z-10 -mx-4 bg-cream-100/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold">{done} of {units.length} read</span>
          <span className={online ? "text-paid" : "text-overdue"}>{online ? "Online" : "Offline"}{queued ? ` · ${queued} waiting to send` : ""}</span>
        </div>
        <div className="mt-2 h-2 rounded-full bg-white" aria-hidden><div className="h-2 rounded-full bg-pink-500" style={{ width: `${(100 * done) / Math.max(1, units.length)}%` }} /></div>
        {queued > 0 && online && <button onClick={flush} className="mt-2 flex items-center gap-1 text-sm font-medium text-plum-800"><CloudArrowUp size={16} /> Send now</button>}
      </div>
      <ol className="space-y-3">
        {units.map((u) => {
          const s = state[u.id];
          return (
            <li key={u.id} className="rounded-2xl bg-white p-4 shadow-soft">
              <form onSubmit={(e) => { e.preventDefault(); submit(u, e.currentTarget); }} className="space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-lg font-semibold">{u.label} <span className="num text-sm font-normal text-ink-600">{u.code}</span></span>
                  <span className="num text-sm text-ink-600">Last: {u.last ?? "—"}</span>
                </div>
                <div className="flex gap-2">
                  <label className="min-w-0 flex-1 text-sm font-medium"><span className="sr-only">{unitWord} reading for {u.label}</span>
                    <input name="reading" inputMode="decimal" autoComplete="off" placeholder={`This month’s reading${u.last != null ? ` (last ${u.last})` : ""}`}
                      defaultValue={s?.reading ?? ""} onChange={(e) => setTyped((t) => ({ ...t, [u.id]: e.target.value }))}
                      className="block h-12 w-full rounded-[8px] border border-line px-3 text-[17px] num outline-none focus:border-plum-800" />
                  </label>
                  <button disabled={s?.status === "busy"} className="btn btn-primary h-12 min-h-12 shrink-0">{s?.status === "busy" ? "…" : "Save"}</button>
                </div>
                {(() => {
                  const v = Number((typed[u.id] ?? "").replace(/[,\s]/g, ""));
                  if (!typed[u.id] || !Number.isFinite(v) || u.last == null) return null;
                  const used = Math.round((v - u.last) * 100) / 100;
                  return (
                    <div className={`num grid grid-cols-3 gap-2 rounded-xl px-3 py-2 text-sm ${used < 0 ? "bg-[#fdecec] text-overdue" : "bg-cream-100 text-ink-900"}`} aria-live="polite">
                      <span><span className="block text-xs text-ink-600">Last month</span>{u.last}</span>
                      <span><span className="block text-xs text-ink-600">This month</span>{v}</span>
                      <span><span className="block text-xs text-ink-600">Used</span><b>{used < 0 ? "Lower than last month: check it" : `${used} units`}</b></span>
                    </div>
                  );
                })()}
                {s && s.status !== "busy" && (
                  <p className={`flex items-start gap-1.5 text-sm ${s.status === "saved" ? "text-paid" : s.status === "queued" ? "text-[#8a5c0f]" : "text-overdue"}`}>
                    {s.status === "saved" ? <CheckCircle size={18} weight="fill" className="mt-0.5 shrink-0" /> : <WarningCircle size={18} className="mt-0.5 shrink-0" />}
                    <span>{s.msg}{s.status === "flagged" ? " (sent to the manager to check)" : ""}</span>
                  </p>
                )}
              </form>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
