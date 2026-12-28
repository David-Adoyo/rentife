"use client";
import { useEffect, useRef, useState } from "react";
import { Play, SpeakerHigh, SpeakerSlash } from "@phosphor-icons/react/dist/ssr";
import { CHAPTERS, WALKTHROUGH } from "@/content/walkthrough";

const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

/** The guided-tour walkthrough in a phone frame, with a chapter list that jumps to each section. */
export function PhoneTour() {
  const v = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(-1);
  const [started, setStarted] = useState(false);
  const [muted, setMuted] = useState(true);
  // Starts muted; the music plays only when the visitor turns the sound on.
  useEffect(() => { if (v.current) v.current.muted = true; }, []);
  const toggleSound = () => { const el = v.current; if (!el) return; el.muted = !el.muted; if (!el.muted && el.volume < 0.2) el.volume = 0.7; setMuted(el.muted); if (el.paused) void el.play(); };
  const jump = (t: number) => {
    const el = v.current; if (!el) return;
    el.currentTime = t; void el.play();
    const r = el.getBoundingClientRect();
    if (r.top < 64 || r.bottom > innerHeight) el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
  };
  const onTime = () => { const t = v.current?.currentTime ?? 0; let i = -1; CHAPTERS.forEach((c, n) => { if (t >= c.t) i = n; }); setActive(i); };
  return (
    <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,360px)_1fr] lg:gap-16">
      <div className="mx-auto w-full max-w-[320px] lg:max-w-none">
        <div className="relative rounded-[2.75rem] bg-plum-950 p-3 shadow-[0_30px_80px_-20px_rgba(53,24,61,0.45)] ring-1 ring-plum-900">
          <div aria-hidden className="absolute left-1/2 top-3 z-10 h-5 w-24 -translate-x-1/2 rounded-b-2xl bg-plum-950" />
          <div className="relative overflow-hidden rounded-[2.1rem] bg-plum-900" style={{ aspectRatio: "720 / 1558" }}>
            <video ref={v} className="h-full w-full object-cover" src={WALKTHROUGH.src} poster={WALKTHROUGH.poster} preload="none" playsInline
              controls={started} onPlay={() => setStarted(true)} onTimeUpdate={onTime} onVolumeChange={() => setMuted(!!v.current?.muted)}
              aria-label="Walkthrough of the Rentife guided tour on a phone, using a demo account with made-up data. Soft background music, muted until you turn the sound on." />
            <button type="button" onClick={toggleSound} aria-pressed={!muted}
              aria-label={muted ? "Turn the music on" : "Turn the music off"}
              className="absolute right-3 top-14 z-10 flex items-center gap-1.5 rounded-full bg-plum-950/80 px-3 py-2 text-xs font-medium text-white shadow-lg backdrop-blur transition hover:bg-plum-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-pink-300">
              {muted ? <SpeakerSlash size={16} weight="fill" aria-hidden /> : <SpeakerHigh size={16} weight="fill" aria-hidden />}
              {muted ? "Sound off" : "Sound on"}
            </button>
            {!started && (
              <button type="button" onClick={() => jump(0)} className="absolute inset-0 flex items-end justify-center pb-16 focus-visible:outline-none">
                <span className="flex items-center gap-2 rounded-full bg-white px-5 py-3 font-medium text-plum-900 shadow-lg ring-plum-300 transition hover:scale-[1.03] focus-visible:ring-4">
                  <Play weight="fill" size={18} aria-hidden /> Play the tour · {mmss(WALKTHROUGH.duration)}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
      <div>
        <p className="text-sm text-ink-600">Jump to any part:</p>
        <ol className="mt-3 grid gap-1 sm:grid-cols-2">
          {CHAPTERS.map((c, i) => (
            <li key={c.t}>
              <button type="button" onClick={() => jump(c.t)} aria-current={i === active ? "true" : undefined}
                className={`flex w-full items-baseline gap-3 rounded-xl px-3 py-1.5 text-left text-sm transition sm:py-2 sm:text-base hover:bg-white ${i === active ? "bg-white font-medium text-plum-900 shadow-soft" : "text-ink-800"}`}>
                <span className="num w-10 shrink-0 text-xs text-ink-600">{mmss(c.t)}</span>
                <span>{c.label}</span>
              </button>
            </li>
          ))}
        </ol>
        <p className="mt-5 text-sm text-ink-600">Recorded on a phone in our demo account. Tenants, payments and amounts are made up; no real messages were sent. Soft background music, off until you tap “Sound off”.</p>
      </div>
    </div>
  );
}
