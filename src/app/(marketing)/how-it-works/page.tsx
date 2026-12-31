import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { GuideLinks } from "@/components/SeoBlocks";
import { breadcrumbs, pageMeta } from "@/lib/seo";
import Link from "next/link";
import { ArrowRight, CheckCircle, XCircle } from "@phosphor-icons/react/dist/ssr";
import { Eyebrow, SectionHeading, SplitHeading } from "@/components/primitives";
import { ProductShowcase, type Shot } from "@/components/home/ProductShowcase";
import { trialDays } from "@/content/pricing";
import { scopeDoes, scopeDoesnt } from "@/content/trust";
import { FeatureRows, FinalCta, PageHero, StadiumCard } from "@/components/Sections";

export const metadata: Metadata = pageMeta({
  title: "Automated M-Pesa Rent Collection & Payment Tracking | Rentife",
  description: "How automated M-Pesa rent collection works: rental payment tracking that matches each payment to the right tenant, issues receipts and shows who owes.",
  path: "/how-it-works",
});

const timeline = [
  ["Tell us about your buildings", "Properties, units and rent amounts. Upload your existing Excel if you have one."],
  ["Connect your Paybill or Till", "Rent keeps going to your own account. No Paybill yet? We’ll walk you through getting one."],
  ["Share unit codes with tenants", "Each tenant gets a short code like SUN-B4 to use as the M-Pesa account number."],
  ["Watch the first payment match", `Up to here Rentife is free. The first automatic match starts your ${trialDays}-day free trial.`],
];

const shots: Shot[] = [
  { id: "payments", label: "M-Pesa reconciliation", title: "Only the unclear payments need you", text: "Most payments match by themselves. When a tenant forgets the account number, Rentife shows its best guesses and remembers your choice for next time.", src: "/product/payments.webp", alt: "Rentife Payments screen: money received this month, share matched automatically, and a review card for an M-Pesa payment with three suggested tenants" },
  { id: "payment", label: "Payments and receipts", title: "Every payment, fully traceable", text: "See exactly what M-Pesa sent, where the money went and the receipt issued for it, with a public page anyone can use to check a receipt.", src: "/product/payment.webp", alt: "Rentife payment detail: matched automatically, the M-Pesa transaction details, the unit it was applied to and the numbered receipt" },
  { id: "tenant", label: "Tenant management", title: "A clear statement for every tenant", text: "Balance owed, rent, tenancy dates and a running statement of charges, payments, credits and waivers.", src: "/product/tenant.webp", alt: "Rentife tenant page showing balance owed, unit, monthly rent and a statement of charges and payments" },
  { id: "statements", label: "Owner statements", title: "Owner statements in one click", text: "Rent collected, commission and approved expenses become a monthly statement, sent as a PDF. Rentife never moves the money.", src: "/product/statements.webp", alt: "Rentife Owners and statements screen with a monthly owner statement, commission and expenses" },
  { id: "portal", label: "Property dashboard", title: "Property owners see their own buildings", text: "A view-only dashboard for each owner: collection rate, what tenants owe, repairs and recent payments.", src: "/product/ownerportal.webp", alt: "Rentife property owner dashboard with a collection ring, amount owed by tenants and recent payments" },
  { id: "reports", label: "Reports", title: "Reports you can hand to anyone", text: "Collection rate by month, arrears ageing, occupancy and income by property, ready to print or export as CSV.", src: "/product/reports.webp", alt: "Rentife Reports screen with collection rate by month and arrears ageing tables" },
  { id: "utilities", label: "Water and power", title: "Meter readings become bills", text: "Caretakers type each reading, unusual readings are flagged, and charges are added to each tenant's invoice.", src: "/product/utilities.webp", alt: "Rentife Utilities screen with water and electricity rounds per property and recent meter readings" },
];

export default function HowItWorks() {
  return (
    <>
      <JsonLd data={breadcrumbs([["How it works", "/how-it-works"]])} />
      <PageHero
        eyebrow="Automated M-Pesa rent collection and rental payment tracking"
        title="Pay, match, receipt, record"
        scene="feed"
        tone="plum"
        photo="/people/carousel-reminders.webp"
        position="40% 8%"
        text="Tenants pay into your own Paybill or Till using their unit code. Rentife matches every payment to the right unit, issues an instant receipt and keeps a clean record you can trust."
      >
        <Link href="/book-setup" className="btn btn-primary">Book a free setup <ArrowRight size={16} weight="bold" /></Link>
      </PageHero>

      <section className="container-x pt-16 sm:pt-24">
        <FeatureRows
          rows={[
            {
              id: "reminders",
              title: "Polite reminders, on schedule",
              scene: "reminder",
              tone: "plum",
              text: "You choose the schedule: before the due date, on the day and after it. Rentife prepares each reminder and stops them once the tenant pays. Sending by SMS and WhatsApp is coming soon.",
              points: ["Quiet hours respected: no messages late at night", "Respectful wording, never threats or shaming", "Late fees are off unless you switch them on"],
            },
            {
              id: "matching",
              title: "Smart matching that learns",
              scene: "match",
              tone: "pink",
              text: "Tenants pay from a spouse’s phone, forget the unit number or type it oddly. Rentife checks the unit code, then phone numbers it has learned, then the payer’s name and amount.",
              points: ["Anything uncertain goes to a one-tap review queue", "Your choice is remembered for next time", "Partial payments carry forward automatically"],
            },
            {
              id: "receipts",
              title: "Instant, numbered receipts",
              scene: "receipt",
              tone: "dusk",
              text: "Every payment gets a numbered digital receipt in your account and the tenant’s portal, with a PDF and a QR code anyone can scan to check it is genuine.",
              points: ["No more handwritten receipt books", "Fewer disputes about who paid what", "Tenants can download a statement any time"],
            },
            {
              id: "utilities",
              title: "Water and power billing without the fights",
              scene: "meter",
              tone: "blush",
              text: "Your caretaker types each meter’s reading and sees the units used straight away. You confirm it, and the charge goes on the tenant’s invoice with last month’s and this month’s readings shown.",
              points: ["Guided meter rounds, unit by unit", "Works offline on site", "Unusual jumps in usage are flagged"],
            },
            {
              id: "deposits",
              title: "Deposits without disputes",
              scene: "deposit",
              tone: "plum",
              text: "Move-in and move-out inspections with timestamped photos, itemised deductions and a deposit record, acknowledged by the tenant.",
            },
            {
              id: "tax",
              title: "A tax estimate, ready before the 20th",
              scene: "tax",
              tone: "pink",
              text: "The tax centre adds up the residential rent recorded in Rentife each month and applies the rate and thresholds in its settings, with reminders before the due date and an export pack. It is an estimate for you to check, not tax advice: it doesn’t see income or expenses outside Rentife and it doesn’t file with KRA. You file on iTax yourself, ideally after checking with KRA or a tax adviser.",
            },
          ]}
        />
      </section>

      <section id="people" className="scroll-mt-28 px-2 pt-24 sm:px-4 sm:pt-36">
        <div className="rounded-[28px] bg-cream-50 py-16 sm:rounded-[28px] sm:py-24">
          <div className="container-x">
            <SplitHeading eyebrow="Caretakers and tenants" title="Good for everyone in the building">
              Caretakers stop being blamed for missing cash. Tenants get proof of every payment and never need another app.
            </SplitHeading>
            <div className="mt-14 space-y-6">
              <StadiumCard
                title="Caretakers never handle rent"
                text="A simple task list for meter rounds, repairs and inspections. They never see rent or payments, and every action is logged."
                href="/book-setup"
                cta="Set up your team"
                scene="tasks"
                tone="blush"
                photo="/people/tile-caretaker.webp"
                position="50% 30%"
              />
              <StadiumCard
                flip
                title="Tenants need no app and no password"
                text="Pay with M-Pesa as today. See receipts, a statement and a rent history letter for loans or visas, and report repairs from a simple web page."
                href="/book-setup"
                cta="Book a free setup"
                scene="letter"
                tone="dusk"
                photo="/people/card-tenant.webp"
                position="35% 40%"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="container-x pt-24 sm:pt-36">
        <Eyebrow>Getting started</Eyebrow>
        <h2 className="display-2 mt-4 max-w-3xl">From sign-up to your first matched payment</h2>
        <ol className="mt-12 grid gap-4 md:grid-cols-4">
          {timeline.map(([t, d], i) => (
            <li key={t} className="relative rounded-2xl bg-white p-7 shadow-soft">
              <span className="num text-sm font-bold text-pink-700">Step {i + 1}</span>
              <p className="mt-3 text-xl font-medium">{t}</p>
              <p className="mt-2 text-ink-600">{d}</p>
            </li>
          ))}
        </ol>
        <p className="mt-8 text-sm text-ink-600">
          Prefer to watch? <Link href="/#tour" className="font-semibold text-plum-800 underline underline-offset-4 hover:text-pink-700">Take the two-minute tour on a phone</Link>.
        </p>
      </section>

      {/* Inside Rentife: real screens (demo data) */}
      <section id="product" className="scroll-mt-20 bg-plum-950 py-20 text-white sm:py-28">
        <div className="container-x">
          <div className="max-w-2xl">
            <p className="kicker !text-pink-300">Inside Rentife</p>
            <h2 className="display-2 mt-3 text-balance">One calm place for every shilling, tenant and building</h2>
            <p className="mt-4 text-lg leading-relaxed text-white/70">Real screens from the Rentife app. The names, units and amounts are demo data from our sample organisation, not real customers.</p>
          </div>
          <div className="mt-10">
            <ProductShowcase shots={shots} />
          </div>
        </div>
      </section>

      {/* Honest scope: Rentife tracks and reconciles; it does not make tenants pay. */}
      <section id="scope" className="scroll-mt-28 container-x py-20 sm:py-24">
        <SectionHeading kicker="Straight answers" title="What Rentife does, and what it doesn’t" center>
          Rentife automates the paperwork around rent. Whether a tenant pays is still between you and your tenant.
        </SectionHeading>
        <div className="mx-auto mt-12 grid max-w-5xl gap-5 md:grid-cols-2">
          <div className="reveal rounded-2xl border border-line bg-white p-7 shadow-card">
            <p className="font-semibold text-plum-800">Rentife does</p>
            <ul className="mt-4 space-y-3">
              {scopeDoes.map((t) => (
                <li key={t} className="flex gap-3 text-ink-600"><CheckCircle size={20} weight="fill" className="mt-0.5 shrink-0 text-paid" aria-hidden />{t}</li>
              ))}
            </ul>
          </div>
          <div className="reveal rounded-2xl border border-line bg-cream-50 p-7">
            <p className="font-semibold text-ink-900">Rentife doesn’t</p>
            <ul className="mt-4 space-y-3">
              {scopeDoesnt.map((t) => (
                <li key={t} className="flex gap-3 text-ink-600"><XCircle size={20} weight="fill" className="mt-0.5 shrink-0 text-ink-400" aria-hidden />{t}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <GuideLinks title="Guides on M-Pesa rent collection" slugs={["m-pesa-rent-reconciliation", "automate-rent-collection-kenya", "track-rent-payments-and-arrears"]} />
      <FinalCta />
    </>
  );
}
