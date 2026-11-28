"use client";

import { useEffect, useState } from "react";
import { Camera, CheckCircle, CloudArrowUp, WarningCircle } from "@phosphor-icons/react";

export type RoundUnit = { id: string; label: string; code: string; last: number | null; done: { reading: number; status: string; flag: string | null } | null };
type Queued = { unit_id: string; meter_type: string; period: string; reading: string; photo?: string; at: number };
const KEY = "rentife-meter-queue";
const load = (): Queued[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; } };
const save = (q: Queued[]) => { try { localStorage.setItem(KEY, JSON.stringify(q)); } catch { /* full: keep in memory */ } };

/** Shrink a photo in the browser (≤ 1280 px JPEG) so it uploads on slow networks and fits the offline queue. */
async function shrink(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const s = Math.min(1, 1280 / Math.max(img.width, img.height));
  const c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.72);
}
const toBlob = async (dataUrl: string) => (await fetch(dataUrl)).blob();

async function send(q: Queued) {
  const f = new FormData();
  f.set("unit_id", q.unit_id); f.set("meter_type", q.meter_type); f.set("period", q.period); f.set("reading", q.reading);
  if (q.photo) f.set("photo", new File([await toBlob(q.photo)], "meter.jpg", { type: "image/jpeg" }));
  const res = await fetch("/api/app/readings", { method: "POST", body: f });
  return { ok: res.ok, body: await res.json().catch(() => ({})) };
}

/**
 * Meter round (masterplan §7.8, §10.2): units in walking order; photo → reading (read automatically when
 * photo reading is on) → caretaker confirms. Works offline: readings wait on the phone and send when back online.
 */
export function MeterRound({ units, meterType, period, ai }: { units: RoundUnit[]; meterType: string; period: string; ai: boolean }) {
  const [state, setState] = useState<Record<string, { status: string; msg: string; reading?: string; suggestion?: number | null }>>(
    Object.fromEntries(units.filter((u) => u.done).map((u) => [u.id, { status: u.done!.status === "flagged" ? "flagged" : "saved", msg: u.done!.flag ?? "Saved", reading: String(u.done!.reading) }])));
  const [queued, setQueued] = useState(0);
  const [online, setOnline] = useState(true);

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
    const fd = new FormData(form);
    const reading = String(fd.get("reading") ?? "").trim();
    const file = fd.get("photo") as File | null;
    setState((s) => ({ ...s, [u.id]: { status: "busy", msg: file?.size ? "Uploading photo…" : "Saving…" } }));
    const photo = file && file.size ? await shrink(file) : undefined;
    const item: Queued = { unit_id: u.id, meter_type: meterType, period, reading, photo, at: Date.now() };
    if (!navigator.onLine) {
      save([...load(), item]); setQueued(load().length);
      setState((s) => ({ ...s, [u.id]: { status: "queued", msg: "No signal: saved on this phone, sends when you’re back online." } })); return;
    }
    try {
      const r = await send(item);
      if (r.body?.needsReading) setState((s) => ({ ...s, [u.id]: { status: "need", msg: r.body.note, suggestion: r.body.extracted } }));
      else if (r.ok && r.body?.ok) setState((s) => ({ ...s, [u.id]: { status: r.body.flag ? "flagged" : "saved", msg: r.body.flag ?? (r.body.extracted != null && reading === "" ? `Read from photo: ${r.body.extracted}` : "Saved"), reading: String(r.body.reading) } }));
      else setState((s) => ({ ...s, [u.id]: { status: "error", msg: r.body?.error ?? "Didn’t save. Try again." } }));
    } catch {
      save([...load(), item]); setQueued(load().length);
      setState((s) => ({ ...s, [u.id]: { status: "queued", msg: "Connection dropped: saved on this phone, sends automatically." } }));
    }
  }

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
                <label className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-plum-300 text-sm font-medium text-plum-800">
                  <Camera size={20} aria-hidden /> Photo of the meter{ai ? " (we read it for you)" : ""}
                  <input name="photo" type="file" accept="image/*" capture="environment" className="sr-only" />
                </label>
                <div className="flex gap-2">
                  <label className="min-w-0 flex-1 text-sm font-medium"><span className="sr-only">Reading for {u.label}</span>
                    <input name="reading" inputMode="decimal" placeholder={s?.suggestion != null ? String(s.suggestion) : ai ? "Reading (optional with a photo)" : "Reading"}
                      defaultValue={s?.reading ?? (s?.suggestion != null ? String(s.suggestion) : "")}
                      className="block h-12 w-full rounded-[8px] border border-line px-3 text-[17px] num outline-none focus:border-plum-800" />
                  </label>
                  <button disabled={s?.status === "busy"} className="btn btn-primary h-12 min-h-12 shrink-0">{s?.status === "busy" ? "…" : "Save"}</button>
                </div>
                {s && s.status !== "busy" && (
                  <p className={`flex items-start gap-1.5 text-sm ${s.status === "saved" ? "text-paid" : s.status === "queued" || s.status === "need" ? "text-[#8a5c0f]" : "text-overdue"}`}>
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
