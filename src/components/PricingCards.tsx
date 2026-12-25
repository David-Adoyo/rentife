import Link from "next/link";
import { Check } from "@phosphor-icons/react/dist/ssr";
import { compare, featured, included, ksh, plans } from "@/content/pricing";

/** The three plans. Growth is highlighted. Features come from content/pricing.ts, the single source for prices. */
export function PricingCards({ compact = false }: { compact?: boolean }) {
  return (
    <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">
      {plans.map((p, idx) => {
        const hi = p.id === featured;
        // What this plan adds over the one before it.
        const extras = compare.filter(([, ...on]) => on[idx] && (idx === 0 || !on[idx - 1])).map(([f]) => f);
        const all = compare.filter(([f, ...on]) => on[idx] && !f.startsWith("Matching")).map(([f]) => f);
        const items = compact ? extras.slice(0, 3) : [...included, ...all];
        return (
          <div
            key={p.id}
            className={`relative flex flex-col rounded-2xl p-7 sm:p-8 ${hi ? "bg-plum-800 text-white shadow-float lg:-my-3 lg:py-11" : "border border-line bg-white shadow-card"}`}
          >
            <div className="flex items-center justify-between gap-3">
              <p className={`text-lg font-semibold ${hi ? "text-white" : "text-ink-900"}`}>{p.name}</p>
              {hi && <span className="rounded-full bg-pink-300 px-2.5 py-1 text-xs font-bold text-plum-900">Recommended</span>}
            </div>
            <p className={`mt-1 text-sm ${hi ? "text-white/75" : "text-ink-600"}`}>{p.for}</p>
            <p className="num mt-6 flex items-baseline gap-1.5">
              <span className={`text-lg ${hi ? "text-white/70" : "text-ink-600"}`}>KSh</span>
              <span className="text-[3.5rem] font-medium leading-none tracking-tight">{p.perUnit}</span>
            </p>
            <p className={`mt-2 text-sm ${hi ? "text-white/75" : "text-ink-600"}`}>per occupied unit, per month</p>
            <p className={`num mt-1 text-sm ${hi ? "text-white/75" : "text-ink-600"}`}>
              {p.maxUnits ? `${p.minUnits}–${p.maxUnits} units` : `${p.minUnits}+ units, or any agency`} · minimum {ksh(p.minimum)} a month
            </p>
            <ul className={`mt-6 flex-1 space-y-2.5 border-t pt-6 text-[0.9375rem] ${hi ? "border-white/15" : "border-line"}`}>
              {compact && idx > 0 && <li className={hi ? "text-white/75" : "text-ink-600"}>Everything in {plans[idx - 1].name}, plus:</li>}
              {items.map((i) => (
                <li key={i} className="flex gap-2.5">
                  <Check size={18} weight="bold" className={`mt-0.5 shrink-0 ${hi ? "text-pink-300" : "text-plum-600"}`} aria-hidden />
                  {i}
                </li>
              ))}
            </ul>
            <Link href="/book-setup" className={`btn btn-lg mt-8 w-full ${hi ? "btn-light" : "btn-primary"}`}>
              Book a free setup
            </Link>
          </div>
        );
      })}
    </div>
  );
}
