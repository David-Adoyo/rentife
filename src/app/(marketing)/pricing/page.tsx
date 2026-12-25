import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { Check } from "@phosphor-icons/react/dist/ssr";
import { Eyebrow, SplitHeading } from "@/components/primitives";
import { CostCalculator } from "@/components/CostCalculator";
import { Faq, FinalCta } from "@/components/Sections";
import { compare, plans } from "@/content/pricing";
import { PricingCards } from "@/components/PricingCards";

export const metadata: Metadata = pageMeta({
  title: "Pricing: Rent Collection Software in Kenya | Rentife",
  description: "Rentife pricing in KES: pay per occupied unit per month, from KSh 40 to KSh 80 a unit. Free until your first M-Pesa payment is matched automatically.",
  path: "/pricing",
});

export default function Pricing() {
  return (
    <>
      <section className="container-x pt-14 sm:pt-20">
        <SplitHeading as="h1" size="display-1" eyebrow="Rentife pricing in Kenya shillings" title="Pay per occupied unit">
          Free until your first payment is matched automatically. Vacant units cost nothing, and your plan follows your portfolio as it grows.
          <a href="#calculator" className="mt-4 block font-semibold text-plum-800 underline underline-offset-4 hover:text-pink-700">Work out your cost in 10 seconds &darr;</a>
        </SplitHeading>
      </section>

      <section className="container-x pt-14">
        <PricingCards />
        <p className="mt-6 text-center text-sm text-ink-600">
          Booking is optional. <Link href="/signup" className="font-semibold text-plum-800 underline underline-offset-4">Create a free account</Link> to set up on your own, or <Link href="/how-it-works" className="font-semibold text-plum-800 underline underline-offset-4">see how it works</Link> first.
        </p>
      </section>

      <section id="calculator" className="container-x scroll-mt-24 pt-20 sm:pt-24">
        <SplitHeading eyebrow="Pricing calculator" title="Work out your monthly cost">
          Enter your occupied units. The calculator picks your plan, applies its minimum and shows the sum, so there are no surprises on your invoice.
        </SplitHeading>
        <div className="mt-10">
          <CostCalculator />
        </div>
      </section>

      <section className="container-x pt-24 sm:pt-32">
        <Eyebrow>Compare plans</Eyebrow>
        <h2 className="display-2 mt-4">What each plan includes</h2>
        <div className="mt-10 overflow-x-auto rounded-2xl bg-white shadow-soft">
          <table className="w-full min-w-[560px] text-left">
            <thead>
              <tr className="border-b border-line">
                <th scope="col" className="p-5 font-semibold">Feature</th>
                {plans.map((p) => (
                  <th key={p.name} scope="col" className="p-5 text-center font-semibold">{p.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {compare.map(([f, ...v]) => (
                <tr key={f} className="border-b border-line last:border-0">
                  <th scope="row" className="p-5 font-normal">{f}</th>
                  {v.map((on, i) => (
                    <td key={i} className="p-5 text-center">
                      {on ? <Check size={20} weight="bold" className="mx-auto text-paid" aria-label="Included" /> : <span className="text-ink-400" aria-label="Not included">—</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="container-x pt-24 sm:pt-32">
        <h2 className="display-2 mb-10">Pricing questions</h2>
        <Faq
          items={[
            { q: "When do I start paying?", a: "Rentife is free until your first payment is matched automatically. That starts a 30-day trial; after it, you pay per occupied unit each month." },
            { q: "Do vacant units count?", a: "No. You only pay for occupied units." },
            { q: "Which plan am I on?", a: "It follows the number of occupied units: Starter up to 30, Growth from 31 to 100, and Agency above 100 or whenever you manage for other owners. Each plan’s minimum matches the top of the plan before it, so your bill never jumps when you grow." },
            { q: "Does Rentife take a cut of my rent?", a: "No. Rent goes straight to your own Paybill, Till or bank. Rentife never receives or holds it." },
            { q: "Does Rentife guarantee my rent?", a: "No. Rentife tracks and matches the payments tenants make, sends receipts and reminders, and shows who owes what. It can’t make a tenant pay, and it never advances or insures rent." },
            { q: "Do I have to book a call?", a: "No. You can create a free account and set up on your own. Booking a setup is optional: our team imports your tenants and connects your Paybill with you, at no cost." },
            { q: "What happens if I stop paying for Rentife?", a: "Rent keeps flowing into your own account. Your records stay available to view and export." },
          ]}
        />
      </section>

      <FinalCta />
    </>
  );
}
