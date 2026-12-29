"use client";

import { useState } from "react";
import { ImageSquare, Trash } from "@phosphor-icons/react";
import { BRAND_PRESETS, DEFAULT_BRAND, onBrand } from "@/lib/branding";

/**
 * Logo and brand colour fields for a property (used when adding a property and on its page).
 * Shows a live preview of the receipt header the tenant will see.
 */
export function BrandingFields({ name, logo, color, idPrefix = "b" }: { name: string; logo?: string | null; color?: string | null; idPrefix?: string }) {
  const [preview, setPreview] = useState<string | null>(logo ?? null);
  const [removed, setRemoved] = useState(false);
  const [hex, setHex] = useState((color ?? DEFAULT_BRAND).toLowerCase());
  const [err, setErr] = useState<string | null>(null);
  const text = onBrand(hex);

  return (
    <div className="space-y-4">
      <div>
        <span className="text-sm font-medium">Logo <span className="font-normal text-ink-600">(optional)</span></span>
        <div className="mt-1.5 flex items-center gap-3">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {preview && !removed ? <img src={preview} alt="Logo preview" className="h-full w-full object-contain p-1" /> : <ImageSquare size={26} className="text-ink-400" aria-hidden />}
          </span>
          <div className="min-w-0 space-y-1">
            <label htmlFor={`${idPrefix}-logo`} className="btn btn-outline h-10 min-h-10 cursor-pointer">{preview && !removed ? "Change logo" : "Upload logo"}</label>
            <input id={`${idPrefix}-logo`} name="logo" type="file" accept="image/png,image/jpeg" className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0]; setErr(null);
                if (!f) return;
                if (f.size > 2_097_152) { setErr("The logo must be smaller than 2 MB."); e.target.value = ""; return; }
                if (!["image/png", "image/jpeg"].includes(f.type)) { setErr("Use a PNG or JPEG image."); e.target.value = ""; return; }
                setPreview(URL.createObjectURL(f)); setRemoved(false);
              }} />
            <p className="text-xs text-ink-600">PNG or JPEG, up to 2 MB. A square or wide logo on a plain background works best.</p>
            {logo && !removed && (
              <button type="button" onClick={() => { setRemoved(true); setPreview(null); }} className="flex items-center gap-1 text-xs font-medium text-overdue"><Trash size={14} /> Remove logo</button>
            )}
            {removed && <input type="hidden" name="remove_logo" value="1" />}
            {err && <p role="alert" className="text-xs text-overdue">{err}</p>}
          </div>
        </div>
      </div>

      <fieldset>
        <legend className="text-sm font-medium">Brand colour</legend>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          {BRAND_PRESETS.map((c) => (
            <button key={c} type="button" onClick={() => setHex(c)} aria-label={`Use colour ${c}`} aria-pressed={hex === c}
              className={`h-8 w-8 rounded-full ring-offset-2 transition ${hex === c ? "ring-2 ring-ink-900" : "ring-1 ring-line"}`} style={{ backgroundColor: c }} />
          ))}
          <label className="flex h-8 items-center gap-1.5 rounded-full border border-line px-2 text-xs font-medium">
            <input type="color" value={hex} onChange={(e) => setHex(e.target.value.toLowerCase())} aria-label="Pick a custom colour" className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0" />
            Custom
          </label>
          <input type="hidden" name="brand_color" value={hex} />
        </div>
      </fieldset>

      <div aria-hidden className="overflow-hidden rounded-xl border border-line">
        <div className="flex items-center justify-between gap-3 px-4 py-3" style={{ backgroundColor: hex, color: text }}>
          <span className="flex min-w-0 items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {preview && !removed ? <img src={preview} alt="" className="h-7 w-7 rounded bg-white object-contain p-0.5" /> : null}
            <span className="truncate text-sm font-semibold">{name || "Your property"}</span>
          </span>
          <span className="text-xs opacity-80">Receipt</span>
        </div>
        <p className="bg-white px-4 py-2 text-xs text-ink-600">Preview of the header on receipts, the how-to-pay notice and the tenant portal.</p>
      </div>
    </div>
  );
}
