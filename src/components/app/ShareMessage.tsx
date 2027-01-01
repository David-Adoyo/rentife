"use client";

import { useState } from "react";
import { Check, Copy, WhatsappLogo } from "@phosphor-icons/react";

/** Pass a message on yourself: copy it, or open your own WhatsApp with it typed in, ready to send. */
export function ShareMessage({ text, phone }: { text: string; phone?: string | null }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setState("copied"); } catch { setState("failed"); }
    setTimeout(() => setState("idle"), 2500);
  };
  return (
    <span className="flex flex-wrap gap-2">
      <button type="button" onClick={copy} className="btn btn-outline h-9 min-h-9 px-3 text-sm" aria-live="polite">
        {state === "copied" ? <><Check size={15} aria-hidden /> Copied</> : state === "failed" ? "Couldn’t copy" : <><Copy size={15} aria-hidden /> Copy message</>}
      </button>
      {phone && <a href={`https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className="btn btn-outline h-9 min-h-9 px-3 text-sm"><WhatsappLogo size={15} aria-hidden /> Open in WhatsApp</a>}
    </span>
  );
}
