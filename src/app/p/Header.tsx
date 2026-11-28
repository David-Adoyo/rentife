import Image from "next/image";
import type { Lang } from "@/lib/portal/i18n";

export function PortalHeader({ lang, org }: { lang: Lang; org?: string }) {
  return (
    <header className="bg-plum-900 text-white">
      <div className="mx-auto flex max-w-xl items-center justify-between gap-3 px-4 py-3">
        <span className="flex min-w-0 items-center gap-2">
          <Image src="/brand/rentife-mark-white.png" alt="" width={491} height={502} className="h-6 w-auto" />
          <span className="truncate text-sm font-semibold">{org ?? "Rentife"}</span>
        </span>
        <nav aria-label="Language" className="flex shrink-0 gap-1 text-sm">
          <a href="/p/lang/en" aria-current={lang === "en" ? "true" : undefined} className={`rounded-full px-2.5 py-1 ${lang === "en" ? "bg-white text-plum-900" : "text-white/80"}`}>EN</a>
          <a href="/p/lang/sw" aria-current={lang === "sw" ? "true" : undefined} className={`rounded-full px-2.5 py-1 ${lang === "sw" ? "bg-white text-plum-900" : "text-white/80"}`}>SW</a>
        </nav>
      </div>
    </header>
  );
}
