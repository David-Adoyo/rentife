import { ArrowsLeftRight, Buildings, ChartBar, CheckCircle, House, Receipt, Users, Wallet } from "@phosphor-icons/react/dist/ssr";
import { Money } from "@/components/primitives";

/*
 * Marketing mock-up of the Rentife dashboard with sample data. Every element mirrors something the app does today
 * (collection rate, arrears, automatic M-Pesa matching with a confidence score, numbered receipts, payment allocation),
 * and it is labelled as an illustration on the page.
 */

const payments = [
  { time: "9:14", who: "Wanjiru K.", unit: "SUN-B4", amount: 1500000, status: "matched" },
  { time: "9:02", who: "Otieno O.", unit: "ACA-A2", amount: 1200000, status: "matched" },
  { time: "8:47", who: "KAMAU", unit: "3 possible units", amount: 500000, status: "review" },
  { time: "8:31", who: "Achieng A.", unit: "BAR-A3", amount: 950000, status: "matched" },
  { time: "8:05", who: "Mutua J.", unit: "SUN-A1", amount: 1500000, status: "matched" },
] as const;

const properties = [
  { name: "Sunrise Court", units: 24, pct: 94 },
  { name: "Acacia Apartments", units: 21, pct: 81 },
  { name: "Baraka Flats", units: 16, pct: 68 },
];

const side = [
  { icon: House, label: "Home", active: true },
  { icon: Buildings, label: "Properties" },
  { icon: Users, label: "Tenants" },
  { icon: Wallet, label: "Payments" },
  { icon: Receipt, label: "Billing" },
  { icon: ChartBar, label: "Reports" },
];

export function HeroProduct() {
  return (
    <div className="relative">
      {/* Soft brand glow behind the product */}
      <div aria-hidden className="absolute -inset-x-10 -top-10 bottom-0 -z-10 bg-[radial-gradient(60%_55%_at_50%_45%,rgba(112,75,120,0.16),transparent_70%)]" />

      <figure className="relative mx-auto max-w-[1000px]">
        <div className="overflow-hidden rounded-[18px] border border-plum-800/10 bg-white shadow-float">
          {/* Window bar */}
          <div className="flex items-center gap-2 border-b border-line bg-cream-50 px-4 py-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-ink-900/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-ink-900/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-ink-900/15" />
            <span className="ml-3 hidden rounded-md bg-white px-3 py-0.5 text-[11px] text-ink-600 ring-1 ring-line sm:block">rentife.co.ke/app</span>
          </div>
          <div className="flex">
            {/* Sidebar, as in the app */}
            <div className="hidden w-[176px] shrink-0 bg-plum-900 px-3 py-4 text-white md:block">
              <p className="rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-medium">Mwangaza Homes</p>
              <ul className="mt-4 space-y-0.5 text-[12px]">
                {side.map(({ icon: Icon, label, active }) => (
                  <li key={label} className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 ${active ? "bg-white/15 font-semibold" : "text-white/70"}`}>
                    <Icon size={14} aria-hidden /> {label}
                  </li>
                ))}
              </ul>
            </div>

            <div className="min-w-0 flex-1 bg-cream-100 p-3.5 sm:p-5">
              <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-pink-700">December 2026</p>
                  <p className="text-[15px] font-medium sm:text-lg">Good morning, Grace</p>
                </div>
                <span className="mb-0.5 rounded-full bg-paid/10 px-2.5 py-1 text-[10px] font-semibold text-[#176b42] sm:text-[11px]">5 new payments today</span>
              </div>

              {/* KPIs */}
              <dl className="mt-3.5 grid grid-cols-2 gap-2 sm:mt-4 sm:grid-cols-4 sm:gap-2.5">
                {[
                  { k: "Collected", v: <Money cents={124000000} /> },
                  { k: "Expected", v: <Money cents={151200000} /> },
                  { k: "Collection rate", v: <span className="num font-medium">82%</span>, bar: 82 },
                  { k: "Outstanding", v: <Money cents={27200000} className="text-overdue" /> },
                ].map((m) => (
                  <div key={m.k} className="rounded-xl bg-white p-2.5 shadow-soft sm:p-3">
                    <dt className="text-[10px] text-ink-600 sm:text-[11px]">{m.k}</dt>
                    <dd className="mt-0.5 text-[13px] sm:text-[15px]">
                      {m.v}
                      {m.bar && <span aria-hidden className="mt-1.5 block h-1 rounded-full bg-plum-100"><span className="block h-1 rounded-full bg-plum-800" style={{ width: `${m.bar}%` }} /></span>}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="mt-2.5 grid gap-2.5 lg:grid-cols-[1.45fr_1fr]">
                {/* Recent M-Pesa payments */}
                <div className="rounded-xl bg-white p-3 shadow-soft sm:p-3.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[12px] font-semibold">Recent M-Pesa payments</p>
                    <p className="text-[10px] text-ink-600">57 of 61 matched automatically</p>
                  </div>
                  <ul className="mt-2 divide-y divide-line">
                    {payments.map((p) => (
                      <li key={p.time} className="flex items-center gap-2.5 py-1.5 text-[11px] sm:text-[12px]">
                        <span className="num w-8 shrink-0 text-ink-600">{p.time}</span>
                        <span className="min-w-0 flex-1 truncate">
                          <span className="font-medium">{p.who}</span> <span className="text-ink-600">· {p.unit}</span>
                        </span>
                        <Money cents={p.amount} className="shrink-0" />
                        {p.status === "matched" ? (
                          <span className="hidden shrink-0 items-center gap-1 rounded-full bg-paid/10 px-2 py-0.5 text-[10px] font-semibold text-[#176b42] sm:inline-flex">
                            <CheckCircle size={11} weight="fill" aria-hidden /> Receipted
                          </span>
                        ) : (
                          <span className="hidden shrink-0 rounded-full bg-partial/15 px-2 py-0.5 text-[10px] font-semibold text-partial sm:inline-flex">Needs you</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Property performance */}
                <div className="hidden rounded-xl bg-white p-3.5 shadow-soft lg:block">
                  <p className="text-[12px] font-semibold">Collection by property</p>
                  <ul className="mt-3 space-y-3">
                    {properties.map((p) => (
                      <li key={p.name} className="text-[11px]">
                        <div className="flex justify-between">
                          <span className="font-medium">{p.name}</span>
                          <span className="num text-ink-600">{p.pct}%</span>
                        </div>
                        <div className="mt-1 h-1.5 rounded-full bg-plum-100">
                          <div className={`h-1.5 rounded-full ${p.pct >= 80 ? "bg-plum-800" : "bg-pink-500"}`} style={{ width: `${p.pct}%` }} />
                        </div>
                        <p className="mt-0.5 text-[10px] text-ink-600">{p.units} occupied units</p>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Floating cards: the life of one payment */}
        <div aria-hidden className="float-slow absolute -left-14 top-24 hidden w-[232px] rounded-2xl bg-white p-3.5 shadow-float ring-1 ring-line xl:block">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-paid">M-Pesa</p>
          <p className="mt-1 text-[12px] leading-snug">
            <b>Confirmed.</b> KSh 15,000 sent to Sunrise Court for account <b>SUN-B4</b> at 9:14 AM.
          </p>
        </div>
        <div aria-hidden className="float-slower absolute -left-14 bottom-14 hidden w-[224px] rounded-2xl bg-white p-3.5 shadow-float ring-1 ring-line xl:block">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-pink-700">
            <ArrowsLeftRight size={12} weight="bold" /> Matched automatically
          </p>
          <p className="mt-1.5 text-[13px] font-medium">Wanjiru K. · SUN-B4</p>
          <div className="mt-2 flex items-center gap-2">
            <div className="h-1.5 flex-1 rounded-full bg-plum-100"><div className="h-1.5 w-full rounded-full bg-paid" /></div>
            <span className="num text-[11px] font-semibold text-paid">100% sure</span>
          </div>
        </div>
        <div aria-hidden className="float-slower absolute -bottom-10 -right-12 hidden w-[220px] overflow-hidden rounded-2xl bg-white shadow-float ring-1 ring-line xl:block">
          <div className="flex items-center justify-between bg-plum-800 px-3.5 py-2 text-white">
            <span className="text-[11px] font-semibold">Rentife receipt</span>
            <span className="num text-[10px] text-white/70">RCT-2026-000456</span>
          </div>
          <div className="px-3.5 py-3">
            <p className="text-[10px] text-ink-600">December rent · SUN-B4</p>
            <Money cents={1500000} className="mt-0.5 block text-xl" />
            <p className="mt-1.5 flex items-center gap-1 text-[10px] font-semibold text-paid"><CheckCircle size={12} weight="fill" /> In the tenant’s portal</p>
          </div>
        </div>
        <div aria-hidden className="float-slow absolute -right-12 -top-10 hidden w-[224px] rounded-2xl bg-white p-3.5 shadow-float ring-1 ring-line xl:block">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-600">Payment applied</p>
          <dl className="num mt-2 space-y-1 text-[11.5px]">
            <div className="flex justify-between"><dt className="text-ink-600">November balance</dt><dd>KSh 3,000</dd></div>
            <div className="flex justify-between"><dt className="text-ink-600">December rent</dt><dd>KSh 12,000</dd></div>
            <div className="flex justify-between border-t border-line pt-1 font-semibold"><dt>Still to pay</dt><dd className="text-partial">KSh 3,000</dd></div>
          </dl>
        </div>

        <figcaption className="mt-4 text-center xl:mt-14 text-xs text-ink-600">Illustration of the Rentife dashboard with sample data.</figcaption>
      </figure>
    </div>
  );
}
