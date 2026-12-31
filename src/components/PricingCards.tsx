import Link from "next/link";
import { Check } from "@phosphor-icons/react/dist/ssr";
import { included, ksh, minimum, tiers } from "@/content/pricing";

/**
 * The pricing bands (from src/core/pricing.ts via content/pricing.ts, the single source shared with billing).
 * Every band includes every feature; the band only sets the rate, which applies to all occupied units.
 */
export function PricingCards({ compact = false }: { compact?: boolean }) {
  return (
    <div>
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Rentife pricing by number of occupied units">
        {tiers.map((t) => {
          const custom = t.rate == null;
          return (
            <li key={t.id} className={`flex flex-col rounded-2xl p-6 sm:p-7 ${custom ? "bg-plum-800 text-white shadow-float" : "border border-line bg-white shadow-card"}`}>
              <p className={`num text-base font-semibold ${custom ? "text-pink-300" : "text-pink-700"}`}>{t.maxUnits ? `${t.minUnits}–${t.maxUnits}` : `${t.minUnits}+`} occupied units</p>
              {custom ? (
                <p className="mt-5 text-[2.5rem] font-medium leading-none tracking-tight">Custom</p>
              ) : (
                <p className="num mt-5 flex items-baseline gap-1.5">
                  <span className="text-lg text-ink-600">KSh</span>
                  <span className="text-[3.25rem] font-medium leading-none tracking-tight text-ink-900">{t.rate}</span>
                </p>
              )}
              <p className={`mt-2 text-sm ${custom ? "text-white/80" : "text-ink-600"}`}>
                {custom ? "A quotation for large portfolios and agencies." : "per occupied unit, per month"}
              </p>
              {!custom && (
                <p className="num mt-4 border-t border-line pt-4 text-sm text-ink-600">
                  e.g. {t.minUnits === 1 ? 30 : t.minUnits} units: <span className="font-semibold text-ink-900">{ksh((t.minUnits === 1 ? 30 : t.minUnits) * (t.rate as number))}</span> a month
                </p>
              )}
              <Link href={custom ? "/book-setup?for=portfolio" : "/book-setup"} className={`btn mt-6 w-full ${custom ? "btn-light" : "btn-outline"} ${compact ? "" : "btn-lg"}`}>
                {custom ? "Request a quote" : "Book a free setup"}
              </Link>
            </li>
          );
        })}
      </ol>

      <div className="mt-6 grid gap-6 rounded-2xl border border-line bg-white p-6 shadow-card sm:p-8 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <p className="text-lg font-semibold text-ink-900">Every feature in every band</p>
          <p className="mt-2 text-[0.9375rem] text-ink-600">
            Your rate is set by your portfolio size and applies to every occupied unit. Vacant units are free, the minimum is {ksh(minimum)} a month, and setup is free.
          </p>
        </div>
        <ul className={`grid gap-x-6 gap-y-2.5 text-[0.9375rem] sm:grid-cols-2 ${compact ? "" : ""}`}>
          {included.map((i) => (
            <li key={i} className="flex gap-2.5">
              <Check size={18} weight="bold" className="mt-0.5 shrink-0 text-plum-600" aria-hidden />
              {i}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
