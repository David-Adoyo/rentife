"use client";

import Image from "next/image";
import { useId, useRef, useState, type KeyboardEvent } from "react";

export type Shot = { id: string; label: string; title: string; text: string; src: string; alt: string };

/** Tabs of real Rentife screenshots (demo organisation). Arrow keys move between tabs. */
export function ProductShowcase({ shots }: { shots: Shot[] }) {
  const [i, setI] = useState(0);
  const base = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const s = shots[i];

  const onKey = (e: KeyboardEvent) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + shots.length) % shots.length;
    setI(n);
    tabs.current[n]?.focus();
  };

  return (
    <div>
      <div role="tablist" aria-label="Rentife screens" onKeyDown={onKey} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
        {shots.map((t, n) => (
          <button
            key={t.id}
            ref={(el) => { tabs.current[n] = el; }}
            role="tab"
            id={`${base}-tab-${t.id}`}
            aria-selected={n === i}
            aria-controls={`${base}-panel`}
            tabIndex={n === i ? 0 : -1}
            onClick={() => setI(n)}
            className={`shrink-0 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
              n === i ? "bg-white text-plum-800 shadow-soft ring-1 ring-plum-800/15" : "text-white/80 hover:bg-white/10 hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div id={`${base}-panel`} role="tabpanel" aria-labelledby={`${base}-tab-${s.id}`} className="mt-6 grid gap-8 lg:grid-cols-[1fr_2.1fr] lg:items-center lg:gap-12">
        <div key={s.id} className="animate-rise">
          <h3 className="display-3 text-white">{s.title}</h3>
          <p className="mt-3 leading-relaxed text-white/75">{s.text}</p>
        </div>
        <div className="overflow-hidden rounded-[14px] bg-white p-1.5 shadow-float ring-1 ring-white/10">
          <Image
            key={s.src}
            src={s.src}
            alt={s.alt}
            width={1366}
            height={800}
            sizes="(min-width: 1024px) 760px, 100vw"
            className="animate-rise h-auto w-full rounded-[10px]"
          />
        </div>
      </div>
    </div>
  );
}
