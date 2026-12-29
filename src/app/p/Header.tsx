import Image from "next/image";
import type { Lang } from "@/lib/portal/i18n";
import { brandColor, logoUrl, onBrand } from "@/lib/branding";

export function PortalHeader({ lang, org, property, logo, color }: { lang: Lang; org?: string; property?: string; logo?: string | null; color?: string | null }) {
  const bg = color ? brandColor(color) : null, fg = bg ? onBrand(bg) : "#ffffff", light = fg !== "#ffffff";
  return (
    <header className={bg ? "" : "bg-plum-900 text-white"} style={bg ? { backgroundColor: bg, color: fg } : undefined}>
      <div className="mx-auto flex max-w-xl items-center justify-between gap-3 px-4 py-3">
        <span className="flex min-w-0 items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {logo ? <img src={logoUrl(logo)!} alt="" className="h-8 w-8 shrink-0 rounded-md bg-white object-contain p-0.5" />
            : <Image src={light ? "/brand/rentife-mark.png" : "/brand/rentife-mark-white.png"} alt="" width={491} height={502} className="h-6 w-auto" />}
          <span className="min-w-0"><span className="block truncate text-sm font-semibold">{property ?? org ?? "Rentife"}</span>{property && org && <span className="block truncate text-xs opacity-80">{org}</span>}</span>
        </span>
        <nav aria-label="Language" className="flex shrink-0 gap-1 text-sm">
          <a href="/p/lang/en" aria-current={lang === "en" ? "true" : undefined} className={`rounded-full px-2.5 py-1 ${lang === "en" ? "bg-white text-plum-900" : "opacity-80"}`}>EN</a>
          <a href="/p/lang/sw" aria-current={lang === "sw" ? "true" : undefined} className={`rounded-full px-2.5 py-1 ${lang === "sw" ? "bg-white text-plum-900" : "opacity-80"}`}>SW</a>
        </nav>
      </div>
    </header>
  );
}
