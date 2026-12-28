"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { trackById, type TrackId } from "@/content/tour";

const KEY = "rentife.tour";
type State = { track: TrackId; i: number };
const read = (): State | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { return null; } };
const save = (s: State | null) => { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); window.dispatchEvent(new Event(KEY)); };

/** A link on the tour page that starts the tour at a step and opens that screen. */
export function TourLink({ track, i, href, children, className }: { track: TrackId; i: number; href: string; children: React.ReactNode; className?: string }) {
  return <Link href={href} className={className} onClick={() => save({ track, i })}>{children}</Link>;
}

/** The bar along the bottom of every app screen while a tour is running: where you are, and Back / Next. */
export function TourBar() {
  const [s, setS] = useState<State | null>(null);
  const router = useRouter();
  const path = usePathname();
  useEffect(() => { const sync = () => setS(read()); sync(); window.addEventListener(KEY, sync); return () => window.removeEventListener(KEY, sync); }, [path]);
  const track = trackById(s?.track);
  if (!s || !track || path === "/app/tour") return null;
  const step = track.steps[s.i];
  if (!step) return null;
  const go = (i: number) => { const next = track.steps[i]; if (!next) return; save({ track: track.id, i }); router.push(next.href); };
  const last = s.i === track.steps.length - 1;
  return (
    <>
      <div aria-hidden className="h-44 sm:h-36" />
      <aside aria-label="Guided tour" className="fixed inset-x-0 bottom-0 z-40 border-t border-plum-200 bg-white/95 px-4 py-3 shadow-[0_-8px_30px_rgba(53,24,61,0.12)] backdrop-blur lg:left-64">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wide text-pink-700">Guided tour · {track.label} · step {s.i + 1} of {track.steps.length} · {step.screen}</p>
            <p className="mt-0.5 font-medium text-plum-900">{step.title}</p>
            <p className="mt-0.5 line-clamp-2 text-sm text-ink-700">{step.demo ?? step.what}</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Link href="/app/tour" className="btn btn-outline h-10 min-h-10 px-3 text-sm">All steps</Link>
            <button type="button" className="btn btn-outline h-10 min-h-10 px-3 text-sm" disabled={s.i === 0} onClick={() => go(s.i - 1)}>Back</button>
            {last
              ? <button type="button" className="btn btn-primary h-10 min-h-10 px-4 text-sm" onClick={() => { save(null); router.push("/app/tour?done=1"); }}>Finish</button>
              : <button type="button" className="btn btn-primary h-10 min-h-10 px-4 text-sm" onClick={() => go(s.i + 1)}>Next: {track.steps[s.i + 1].screen}</button>}
            <button type="button" className="px-2 text-sm text-ink-600 underline" onClick={() => save(null)}>End tour</button>
          </div>
        </div>
      </aside>
    </>
  );
}
