"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle, DeviceMobile, Hash, Scissors, UserCircle, XCircle } from "@phosphor-icons/react";
import type { ActionResult } from "./ActionForm";

export type QueueItem = {
  id: string; amount: number; payer_name: string; msisdn_last3: string | null; bill_ref: string; paid_at: string; provider_ref: string; channel: string;
  suggestions: { tenancy_id: string; unit_code: string; score: number; reasons: string[]; tenant: string }[];
};
export type TenancyOption = { id: string; label: string };

const ksh = (c: number) => `KSh ${(c / 100).toLocaleString("en-KE", { maximumFractionDigits: 0 })}`;
const when = (d: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(d));
const input = "mt-1 block h-10 w-full rounded-[6px] border border-line bg-white px-3 text-[15px] outline-none focus:border-plum-800 focus:ring-2 focus:ring-pink-500/30";

/** Review queue (masterplan §10.8): one Match Card at a time. Keys: 1/2/3 assign, S split, N not ours, → skip. */
export function MatchQueue({ items, tenancies, canEdit, assign, notOurs }: {
  items: QueueItem[]; tenancies: TenancyOption[]; canEdit: boolean;
  assign: (s: ActionResult, f: FormData) => Promise<ActionResult>; notOurs: (s: ActionResult, f: FormData) => Promise<ActionResult>;
}) {
  const [skipped, setSkipped] = useState<string[]>([]);
  const queue = [...items.filter((i) => !skipped.includes(i.id)), ...items.filter((i) => skipped.includes(i.id))];
  const item = queue[0];
  if (!item) return null;
  return (
    <section aria-label="Review queue" className="rounded-[1.5rem] bg-white p-5 shadow-soft sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-medium">Needs you</h2>
          <p className="text-sm text-ink-600">Rentife wasn’t certain who paid these. Once you choose, it remembers the phone for next time.</p>
        </div>
        <div className="min-w-40">
          <p className="text-right text-sm font-semibold">{items.length} left</p>
          <div className="mt-1 h-1.5 rounded-full bg-cream-100" aria-hidden><div className="h-1.5 rounded-full bg-pink-500" style={{ width: `${Math.max(6, 100 / items.length)}%` }} /></div>
        </div>
      </div>
      <Card key={item.id} item={item} tenancies={tenancies} canEdit={canEdit} assign={assign} notOurs={notOurs}
        onSkip={items.length > 1 ? () => setSkipped((s) => [...s.filter((x) => x !== item.id), item.id]) : undefined} />
    </section>
  );
}

function Card({ item, tenancies, canEdit, assign, notOurs, onSkip }: {
  item: QueueItem; tenancies: TenancyOption[]; canEdit: boolean; onSkip?: () => void;
  assign: (s: ActionResult, f: FormData) => Promise<ActionResult>; notOurs: (s: ActionResult, f: FormData) => Promise<ActionResult>;
}) {
  const [mode, setMode] = useState<"pick" | "split" | "not_ours">("pick");
  const [state, action, pending] = useActionState(assign, undefined);
  const [nState, nAction, nPending] = useActionState(notOurs, undefined);
  const forms = useRef<(HTMLFormElement | null)[]>([]);
  useEffect(() => {
    if (!canEdit) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (["INPUT", "SELECT", "TEXTAREA"].includes(t.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (["1", "2", "3"].includes(e.key)) { forms.current[Number(e.key) - 1]?.requestSubmit(); e.preventDefault(); }
      else if (e.key.toLowerCase() === "s") { setMode("split"); e.preventDefault(); }
      else if (e.key.toLowerCase() === "n") { setMode("not_ours"); e.preventDefault(); }
      else if (e.key === "ArrowRight" && onSkip) { onSkip(); e.preventDefault(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canEdit, onSkip]);
  const error = state?.error ?? nState?.error;

  return (
    <article className="mt-5 grid gap-5 lg:grid-cols-[1fr_1.4fr]">
      <div className="rounded-2xl bg-plum-900 p-5 text-white">
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-pink-300">{item.channel === "import" ? "From statement" : "M-Pesa"} · {when(item.paid_at)}</p>
        <p className="num mt-2 text-4xl font-semibold">{ksh(item.amount)}</p>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex items-center gap-2"><UserCircle size={18} aria-hidden /><dt className="sr-only">Payer</dt><dd>{item.payer_name || "No name given"}</dd></div>
          <div className="flex items-center gap-2"><DeviceMobile size={18} aria-hidden /><dt className="sr-only">Phone</dt><dd className="num">{item.msisdn_last3 ? `***${item.msisdn_last3}` : "Phone hidden"}</dd></div>
          <div className="flex items-center gap-2"><Hash size={18} aria-hidden /><dt className="sr-only">Account number typed</dt><dd>Account typed: <b className="num">{item.bill_ref || "(blank)"}</b></dd></div>
        </dl>
        <p className="num mt-4 text-xs text-white/60">{item.provider_ref}</p>
      </div>

      <div>
        {mode === "pick" && (
          <>
            {item.suggestions.length ? <p className="text-sm font-medium">Best guesses</p> : <p className="text-sm text-ink-600">No good guesses. Choose the tenant below, split it, or mark it as not yours.</p>}
            <ol className="mt-2 space-y-2">
              {item.suggestions.map((s, i) => (
                <li key={s.tenancy_id}>
                  <form ref={(el) => { forms.current[i] = el; }} action={action} className="flex items-center gap-3 rounded-xl border border-line p-3">
                    <input type="hidden" name="payment_id" value={item.id} /><input type="hidden" name="tenancy_0" value={s.tenancy_id} /><input type="hidden" name="amount_0" value={item.amount / 100} />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium"><span className="num">{s.unit_code}</span> · {s.tenant} <span className="ml-1 rounded-full bg-cream-100 px-2 py-0.5 text-xs font-semibold">{s.score}%</span></p>
                      <ul className="mt-0.5 text-xs text-ink-600">{s.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
                    </div>
                    {canEdit && <button disabled={pending} className="btn btn-primary h-10 min-h-10 shrink-0">{pending ? "…" : <>Assign <kbd className="ml-1 hidden rounded bg-white/20 px-1.5 text-xs sm:inline">{i + 1}</kbd></>}</button>}
                  </form>
                </li>
              ))}
            </ol>
            {canEdit && (
              <form action={action} className="mt-3 flex flex-wrap items-end gap-2">
                <input type="hidden" name="payment_id" value={item.id} /><input type="hidden" name="amount_0" value={item.amount / 100} />
                <label className="min-w-0 flex-1 text-sm font-medium">Someone else
                  <select name="tenancy_0" required className={input} defaultValue="">
                    <option value="" disabled>Choose a unit</option>
                    {tenancies.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                  </select>
                </label>
                <button disabled={pending} className="btn btn-outline h-10 min-h-10">Assign</button>
              </form>
            )}
          </>
        )}

        {mode === "split" && (
          <form action={action} className="space-y-3">
            <p className="text-sm text-ink-600">Split {ksh(item.amount)} between units, e.g. a parent paying for two flats. The parts must add up to the total.</p>
            <input type="hidden" name="payment_id" value={item.id} />
            {[0, 1, 2].map((i) => (
              <div key={i} className="grid grid-cols-[1fr_8rem] gap-2">
                <select name={`tenancy_${i}`} aria-label={`Unit ${i + 1}`} required={i < 2} className={input} defaultValue={item.suggestions[i]?.tenancy_id ?? ""}>
                  <option value="">{i < 2 ? "Choose a unit" : "(optional third unit)"}</option>
                  {tenancies.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
                <input name={`amount_${i}`} aria-label={`Amount for unit ${i + 1} in KSh`} inputMode="numeric" placeholder="KSh" required={i < 2} className={input} />
              </div>
            ))}
            <button disabled={pending} className="btn btn-primary h-10 min-h-10">Split and receipt</button>
          </form>
        )}

        {mode === "not_ours" && (
          <form action={nAction} className="space-y-3">
            <p className="text-sm text-ink-600">For money paid to your number by mistake. It stays out of every tenant’s balance; arrange the refund with the payer or Safaricom.</p>
            <input type="hidden" name="payment_id" value={item.id} />
            <label className="block text-sm font-medium">Note<input name="note" required minLength={3} placeholder="e.g. Wrong Paybill, refund agreed by phone" className={input} /></label>
            <button disabled={nPending} className="btn btn-primary h-10 min-h-10">Mark as not ours</button>
          </form>
        )}

        {error && <p role="alert" className="mt-3 rounded-xl bg-overdue/10 px-4 py-3 text-sm text-overdue">{error}</p>}
        {(state?.ok || nState?.ok) && <p role="status" className="mt-3 flex items-center gap-2 rounded-xl bg-paid/10 px-4 py-3 text-sm text-paid"><CheckCircle size={18} weight="fill" /> {state?.message ?? nState?.message}</p>}

        {canEdit && (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4 text-sm">
            {mode !== "pick" && <button type="button" onClick={() => setMode("pick")} className="btn btn-outline h-9 min-h-9">Back to guesses</button>}
            {mode !== "split" && <button type="button" onClick={() => setMode("split")} className="btn btn-outline h-9 min-h-9"><Scissors size={16} /> Split <kbd className="hidden text-xs text-ink-600 sm:inline">S</kbd></button>}
            {mode !== "not_ours" && <button type="button" onClick={() => setMode("not_ours")} className="btn btn-outline h-9 min-h-9"><XCircle size={16} /> Not ours <kbd className="hidden text-xs text-ink-600 sm:inline">N</kbd></button>}
            {onSkip && <button type="button" onClick={onSkip} className="btn btn-outline h-9 min-h-9">Skip <ArrowRight size={16} /></button>}
          </div>
        )}
      </div>
    </article>
  );
}

/** Refreshes server data every `seconds` while the tab is visible (live payment feed). */
export function AutoRefresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, seconds * 1000);
    return () => clearInterval(t);
  }, [seconds, router]);
  return null;
}
