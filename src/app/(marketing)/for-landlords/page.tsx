import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbs, faqPage, pageMeta } from "@/lib/seo";
import { GuideLinks, inlineLink, TopicGrid } from "@/components/SeoBlocks";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { Eyebrow, SplitHeading } from "@/components/primitives";
import { CostCalculator } from "@/components/CostCalculator";
import { Faq, FinalCta, PageHero, StadiumCard } from "@/components/Sections";
import { AllPaidPanel, BeforeAfter, faqs } from "@/components/LandlordBlocks";
import { Scene, type SceneKind, type SceneTone } from "@/components/Vignettes";

export const metadata: Metadata = pageMeta({
  title: "Rental Management Software for Landlords in Kenya | Rentife",
  description: "Rental management software for Kenyan landlords: automatic M-Pesa reconciliation, digital receipts, arrears tracking and statements. Rent goes to your own Paybill.",
  path: "/for-landlords",
});

const features: { title: string; text: string; href: string; scene: SceneKind; tone: SceneTone }[] = [
  { title: "Polite reminders", text: "Scheduled before, on and after the due date, and stopped once a tenant pays. SMS and WhatsApp sending is coming soon.", href: "/how-it-works#reminders", scene: "reminder", tone: "plum" },
  { title: "Smart matching", text: "Paid from a spouse’s phone or without the unit code? Rentife still finds the right unit, and learns.", href: "/how-it-works#matching", scene: "match", tone: "pink" },
  { title: "Instant receipts", text: "A numbered receipt for every payment, with a QR code anyone can check.", href: "/how-it-works#receipts", scene: "receipt", tone: "dusk" },
  { title: "Water and power billing", text: "Caretakers type meter readings; the units used become charges on each bill.", href: "/how-it-works#utilities", scene: "meter", tone: "blush" },
  { title: "Deposits without disputes", text: "Move-in and move-out inspections with timestamped photos.", href: "/how-it-works#deposits", scene: "deposit", tone: "plum" },
  { title: "A tax estimate before the 20th", text: "Gross rent recorded and an estimate of what’s due, for you to check and file. Not tax advice.", href: "/how-it-works#tax", scene: "tax", tone: "pink" },
];

export default function ForLandlords() {
  return (
    <>
      <JsonLd data={[breadcrumbs([["For landlords", "/for-landlords"]]), faqPage(faqs)]} />
      <PageHero
        eyebrow="Rental management software for landlords in Kenya"
        title="Know who has paid, without asking"
        scene="ring"
        tone="pink"
        photo="/people/tile-landlord.webp"
        position="50% 18%"
        text="Rentife matches every M-Pesa payment to the right unit, issues a receipt and keeps a clean record, while rent goes straight to your own Paybill. Whether a tenant pays is still up to them; what changes is that you always know where things stand."
      >
        <Link href="/book-setup" className="btn btn-primary">
          Book a free setup <ArrowRight size={16} weight="bold" />
        </Link>
        <Link href="/signup" className="btn btn-outline">
          Create a free account
        </Link>
      </PageHero>

      <section className="container-x pt-16 sm:pt-24">
        <Eyebrow>The 1st of the month, before and after</Eyebrow>
        <h2 className="display-2 mt-4 max-w-3xl">The first week of the month, given back to you</h2>
        <BeforeAfter />
      </section>

      <section className="container-x pt-24 sm:pt-32">
        <SplitHeading eyebrow="What you get" title="Everything a landlord needs, nothing you don’t">
          Six things that take the work out of rent, all included in every plan.
        </SplitHeading>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <Link key={f.title} href={f.href} className="group overflow-hidden rounded-2xl bg-white shadow-soft">
              <Scene kind={f.scene} tone={f.tone} label={false} className="aspect-[4/3] transition-transform duration-500 group-hover:scale-[1.02]" />
              <div className="p-7">
                <h3 className="text-xl font-medium group-hover:text-pink-700">{f.title}</h3>
                <p className="mt-2 text-ink-600">{f.text}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="container-x pt-24 sm:pt-32">
        <SplitHeading eyebrow="See it in action" title="Watch a month of payments fall into place">
          From the first payment to the last receipt, one screen tells you where every unit stands.
        </SplitHeading>
        <AllPaidPanel />
      </section>

      <section id="calculator" className="container-x scroll-mt-24 pt-24 sm:pt-32">
        <SplitHeading eyebrow="Pricing calculator" title="What Rentife would cost you">
          Enter your occupied units to see your plan and monthly cost. Vacant units are free.
        </SplitHeading>
        <div className="mt-12">
          <CostCalculator />
        </div>
      </section>

      <section className="container-x pt-24 sm:pt-32">
        <StadiumCard
          title="Good for tenants too"
          text="An instant receipt for every payment, a rent history letter for loans and visas, and repairs they can report and track. No app to download."
          href="/how-it-works#people"
          cta="What tenants get"
          scene="letter"
          tone="blush"
          photo="/people/card-tenant.webp"
          position="35% 40%"
        />
      </section>

      <section id="faq" className="container-x scroll-mt-28 pt-24 sm:pt-32">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.6fr] lg:gap-20">
          <div>
            <Eyebrow>Questions</Eyebrow>
            <h2 className="display-2 mt-4">Questions landlords ask</h2>
          </div>
          <Faq items={faqs} />
        </div>
      </section>

      <TopicGrid
        eyebrow="Rent collection, in detail"
        title="Rental property management without the paperwork"
        intro={<>What Rentife does each month, from the first M-Pesa payment to your monthly tax figure. New to this? Start with {inlineLink("/guides/how-to-manage-rental-properties-in-kenya", "how to manage rental properties in Kenya")}.</>}
        topics={[
          { h: "Automated rent collection", text: <>Tenants keep paying by M-Pesa into your own Paybill or Till, with their unit code as the account number. Every payment is recorded within seconds. {inlineLink("/guides/automate-rent-collection-kenya", "How automation works")}.</> },
          { h: "M-Pesa reconciliation", text: <>Each payment is matched to the right tenant using the unit code, phone numbers, the payer’s name and the amount owed. When Rentife isn’t sure, it asks you instead of guessing. {inlineLink("/guides/m-pesa-rent-reconciliation", "Reconciliation explained")}.</> },
          { h: "Rent payment tracking", text: "Every tenant has a running statement: rent, water and other charges in, payments out. You see who has paid, who owes and how much at any moment." },
          { h: "Rental arrears, by age", text: <>Arrears grouped by how long they have been owed, payment plans that pause reminders, and polite follow-up. {inlineLink("/guides/track-rent-payments-and-arrears", "Tracking arrears")}.</> },
          { h: "Digital receipts", text: "A numbered receipt for every payment, in your account and the tenant’s portal, with a QR code anyone can use to check it is genuine. No more receipt books." },
          { h: "Rental income and tax", text: <>Rent received each month, collection rate and income by property, plus the gross figure for Monthly Rental Income tax before the 20th. {inlineLink("/guides/monthly-rental-income-tax-kenya", "Rental income tax guide")}.</> },
          { h: "Multiple properties", text: <>Every building on one screen with reports by property, whether your units are in Nairobi, Mombasa, Kisumu, Nakuru, Eldoret, Thika or Kiambu. {inlineLink("/guides/managing-multiple-rental-properties", "Managing several buildings")}.</> },
          { h: "Your money stays yours", text: <>Rentife never receives or holds rent: it only reads payment confirmations from Safaricom. {inlineLink("/security", "How we protect your data")}.</> },
        ]}
      />

      <GuideLinks title="Guides for landlords" slugs={["how-to-manage-rental-properties-in-kenya", "manage-rental-properties-nairobi", "reduce-rental-arrears-kenya", "track-rent-payments-and-arrears", "how-to-choose-property-management-software-kenya", "monthly-rental-income-tax-kenya"]} />

      <FinalCta />
    </>
  );
}
