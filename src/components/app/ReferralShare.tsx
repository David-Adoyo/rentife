"use client";

import { useState } from "react";
import { Copy, Check, WhatsappLogo } from "@phosphor-icons/react";

/** Referral link with copy and WhatsApp share (Plan page). */
export function ReferralShare({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);
  const text = `I use Rentife to match M-Pesa rent payments to tenants and send receipts automatically. Rent goes straight to your own Paybill, and setup is free: ${link}`;
  return (
    <div className="mt-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <code className="num w-full basis-full break-all rounded-xl border border-line bg-cream-100 px-3 py-2.5 text-sm">{link}</code>
        <button type="button" className="btn btn-outline h-10 min-h-10" aria-live="polite"
          onClick={async () => { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>
          {copied ? <><Check size={16} /> Copied</> : <><Copy size={16} /> Copy link</>}
        </button>
        <a className="btn btn-primary h-10 min-h-10" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">
          <WhatsappLogo size={16} /> Share on WhatsApp
        </a>
      </div>
    </div>
  );
}
