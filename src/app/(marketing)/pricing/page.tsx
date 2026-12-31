import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { GuideLinks } from "@/components/SeoBlocks";
import { SITE, breadcrumbs, faqPage, pageMeta } from "@/lib/seo";
import Link from "next/link";
import { Check } from "@phosphor-icons/react/dist/ssr";
import { SplitHeading } from "@/components/primitives";
import { CostCalculator } from "@/components/CostCalculator";
import { Faq, FinalCta } from "@/components/Sections";
import { fromRate, ksh, lowestRate, minimum, monthlyPrice, quoteFrom, terms, tiers, trialDays } from "@/content/pricing";

const bands = tiers.filter((t) => t.rate != null).map((t) => `KSh ${t.rate} for ${t.minUnits}–${t.maxUnits} units`).join(", ");
import { PricingCards } from "@/components/PricingCards";

export const metadata: Metadata = pageMeta({
  title: "Pricing: Property Management Software in Kenya | Rentife",
  description: `Rentife pricing: from KSh ${fromRate} per occupied unit a month, KSh ${lowestRate} for larger portfolios. Vacant units free, free setup, no hidden charges.`,
  path: "/pricing",
});

export default function Pricing() {
  const pricingFaqs = [
            { q: "When do I start paying?", a: `Not until the trial ends. Setup is free. Using Rentife is free until your first payment is matched automatically, and that match starts a ${trialDays}-day free trial. Your first invoice after the trial covers only the days left in that month; after that, you get one invoice on the 1st of each month.` },
            { q: "Can I cancel?", a: "Yes, at any time, by closing your account or emailing support@rentife.co.ke. The current month’s fee stays payable. You can export your records at any time, and for 30 days after you leave." },
            { q: "Do vacant units count?", a: "No. You pay only for occupied units, counted across all your properties on the day each invoice is issued. Units let or vacated during a month show on the next invoice." },
            { q: "How is my rate worked out?", a: `Your total occupied units set your band, and that band’s rate applies to every unit: ${bands}. So 50 units cost ${ksh(monthlyPrice(50) ?? 0)}, less than 49 units at ${ksh(monthlyPrice(49) ?? 0)}. From ${quoteFrom} units, we agree a custom rate with you.` },
            { q: "Is there a minimum?", a: `Yes, ${ksh(minimum)} a month, which covers up to ${Math.floor(minimum / fromRate)} occupied units. With no occupied units there’s nothing to pay.` },
            { q: "What about VAT?", a: "Prices exclude VAT. Where VAT applies, 16% is added and shown separately on your invoice." },
            { q: "I joined before these prices. Does my price change?", a: "No. Customers who joined before this pricing keep their original prices. We will never change your price without telling you in writing first, and any change starts from a future month’s invoice." },
            { q: "Does Rentife take a cut of my rent?", a: "No. Rent goes straight to your own Paybill, Till or bank. Rentife never receives or holds it." },
            { q: "Does Rentife guarantee my rent?", a: "No. Rentife tracks and matches the payments tenants make, sends receipts and reminders, and shows who owes what. It can’t make a tenant pay, and it never advances or insures rent." },
            { q: "Do I have to book a call?", a: "No. You can create a free account and set up on your own. Booking a setup is optional: our team imports your tenants and connects your Paybill with you, at no cost." },
            { q: "Do you have a referral programme?", a: "Yes. Every account has a referral link on its Plan page. When a business you refer pays its first Rentife invoice, your next full monthly invoice is free, with no limit on how many you refer." },
            { q: "What happens if I stop paying for Rentife?", a: "Rent keeps flowing into your own account. Your records stay available to view and export." },
          ];
  const pricingOffers = {
    "@context": "https://schema.org",
    "@type": "OfferCatalog",
    name: "Rentife pricing",
    url: `${SITE}/pricing`,
    itemListElement: tiers.filter((t) => t.rate != null).map((t) => ({
      "@type": "Offer",
      name: `${t.minUnits}${t.maxUnits ? `–${t.maxUnits}` : "+"} occupied units`,
      priceCurrency: "KES",
      price: t.rate,
      priceSpecification: { "@type": "UnitPriceSpecification", price: t.rate, priceCurrency: "KES", unitText: "occupied unit per month", valueAddedTaxIncluded: false },
      itemOffered: { "@id": `${SITE}/#software` },
    })),
  };
  return (
    <>
      <JsonLd data={[breadcrumbs([["Pricing", "/pricing"]]), faqPage(pricingFaqs), pricingOffers]} />
      <section className="container-x pt-14 sm:pt-20">
        <SplitHeading as="h1" size="display-1" eyebrow={`From KSh ${fromRate} per occupied unit/month`} title="Professional Property Management. One Simple Price.">
          Manage rent collection, payment reconciliation, tenant communication and property operations from one platform. Every feature in every band: your portfolio size sets one rate for all your occupied units.
          <a href="#calculator" className="mt-4 block font-semibold text-plum-800 underline underline-offset-4 hover:text-pink-700">Work out your cost in 10 seconds &darr;</a>
          <span className="mt-3 block text-base">Built for <Link href="/for-landlords" className="font-medium text-plum-800 underline">landlords</Link>, <Link href="/for-agents" className="font-medium text-plum-800 underline">agents and property managers</Link> and <Link href="/for-diaspora-owners" className="font-medium text-plum-800 underline">diaspora owners</Link>.</span>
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
          Enter your occupied units. The calculator finds your band, applies its rate to every unit and the monthly minimum, and shows the sum, so there are no surprises on your invoice.
        </SplitHeading>
        <div className="mt-10">
          <CostCalculator />
        </div>
      </section>

      <section className="container-x pt-24 sm:pt-32">
        <SplitHeading eyebrow="The small print, in plain words" title="How Rentife pricing works">
          No contracts to decode. These are the only terms.
        </SplitHeading>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {terms.map((t) => (
            <li key={t} className="flex gap-3 rounded-2xl border border-line bg-white p-5 text-[0.9375rem] shadow-card">
              <Check size={20} weight="bold" className="mt-0.5 shrink-0 text-plum-600" aria-hidden />
              {t}
            </li>
          ))}
        </ul>
      </section>

      <section className="container-x pt-24 sm:pt-32">
        <h2 className="display-2 mb-10">Pricing questions</h2>
        <Faq items={pricingFaqs} />
      </section>

      <GuideLinks title="Choosing property management software" slugs={["how-to-choose-property-management-software-kenya", "property-management-software-vs-manual-rent-collection", "managing-multiple-rental-properties"]} />
      <FinalCta />
    </>
  );
}
