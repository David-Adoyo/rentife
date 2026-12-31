import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbs, pageMeta } from "@/lib/seo";
import { inlineLink, TopicGrid } from "@/components/SeoBlocks";
import { Database, Eye, FileLock, HardDrives, Key, ShieldCheck } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { placeholders } from "@/content/site";
import { Eyebrow, SplitHeading } from "@/components/primitives";
import { FinalCta, PageHero, StadiumCard } from "@/components/Sections";
import { protectedPlain } from "@/content/trust";

export const metadata: Metadata = pageMeta({
  title: "Rentife Security | Property Management Data Protection",
  description: "How Rentife protects landlord and tenant data: rent goes to your own account, two-step sign-in, encrypted M-Pesa keys, isolated data and a full audit trail.",
  path: "/security",
});

const pillars = [
  { icon: Database, t: "Your data stays yours", d: "Every organisation’s data is isolated at the database level. One landlord can never see another’s tenants or payments." },
  { icon: Key, t: "Credentials encrypted", d: "Your M-Pesa connection details are encrypted at rest and never sent to the browser. Even Rentife staff cannot read them." },
  { icon: Eye, t: "Masked by default", d: "Lists show only the last digits of payer phone numbers. We never store full national ID numbers." },
  { icon: FileLock, t: "Records that can’t be rewritten", d: "Payments and statement entries are never edited or deleted. Corrections are made as new, visible adjustments." },
  { icon: ShieldCheck, t: "An audit trail for everything", d: "Who did what, and when, is recorded for every important action, and the trail itself cannot be edited." },
  { icon: HardDrives, t: "Kenya Data Protection Act", d: "Under the Act, you control your tenants’ data and Rentife processes it for you, under a written data processing agreement that lists every sub-processor." },
];

const trustLinks = [
  { t: "Privacy notice", href: "/legal/privacy", d: "What we collect, why, who we share it with and your rights." },
  { t: "Data processing agreement", href: "/legal/dpa", d: "Our duties when handling tenant data for you, with every sub-processor listed." },
  { t: "Terms of service", href: "/legal/terms", d: "Fees, notice periods, cancelling and what each side is responsible for." },
  { t: "How payments are handled", href: "/demo#received", d: "Follow one M-Pesa payment from the tenant to your own account." },
  { t: "System status", href: "/status", d: "Live status of the app, payment processing and messages." },
  { t: "Help centre", href: "/help", d: "Guides for landlords, agents, caretakers and tenants." },
];

export default function Security() {
  return (
    <>
      <JsonLd data={breadcrumbs([["Security", "/security"]])} />
      <PageHero
        eyebrow="Property management data security"
        title="Your money never touches us"
        scene="flow"
        tone="plum"
        photo="/people/card-money.webp"
        position="40% 35%"
        text="Rent goes straight into your own Paybill, Till or bank account. Rentife only reads the payment confirmations, so there is nothing for us to hold, lose or delay."
      />

      <section className="container-x pt-16 sm:pt-24">
        <SplitHeading eyebrow="In plain terms" title="How landlords and tenants are protected">
          No jargon first. The technical detail follows below.
        </SplitHeading>
        <div className="mt-12 grid gap-5 md:grid-cols-2">
          {protectedPlain.map((g) => (
            <div key={g.who} className="rounded-2xl bg-plum-50 p-7 ring-1 ring-plum-100 sm:p-8">
              <h3 className="display-3">{g.who}</h3>
              <ul className="mt-4 space-y-3">
                {g.points.map((t) => (
                  <li key={t} className="flex gap-3 text-ink-600"><ShieldCheck size={20} weight="fill" className="mt-0.5 shrink-0 text-plum-600" aria-hidden />{t}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="container-x pt-20 sm:pt-28">
        <SplitHeading eyebrow="The technical detail" title="Calm, careful and on the record">
          The habits of careful bookkeeping, applied to your buildings.
        </SplitHeading>
        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {pillars.map(({ icon: Icon, t, d }) => (
            <div key={t} className="rounded-2xl bg-white p-8 shadow-soft">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-pink-100 text-pink-700">
                <Icon size={24} weight="fill" aria-hidden />
              </span>
              <h3 className="mt-5 text-xl font-medium">{t}</h3>
              <p className="mt-2 text-ink-600">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="container-x pt-24 sm:pt-32">
        <Eyebrow>Roles and access</Eyebrow>
        <h2 className="display-2 mt-4 max-w-3xl">Everyone sees only what they need</h2>
        <div className="mt-12 space-y-6">
          <StadiumCard
            title="Caretakers can’t touch the money"
            text="Caretakers never see rent or payments, and they cannot record a payment. They log meter readings, repairs and inspections, and can mark a unit vacated."
            href="/how-it-works#people"
            cta="How caretakers work"
            scene="tasks"
            tone="blush"
          />
          <StadiumCard
            flip
            title="Every action leaves a trace"
            text="Managers, accountants and owners each get the access their role needs, limited to the properties they look after. The audit trail shows the rest."
            href="/for-agents#roles"
            cta="Staff roles"
            scene="audit"
            tone="dusk"
          />
        </div>
      </section>

      <TopicGrid
        eyebrow="In detail"
        title="Account security and data protection at Rentife"
        intro={<>Every point below is built into Rentife today. Legal documents: {inlineLink("/legal/privacy", "privacy notice")} and {inlineLink("/legal/dpa", "data processing agreement")}.</>}
        topics={[
          { h: "Account security", text: "Owners and managers must use two-step sign-in with an authenticator app. You get an email when your account is used on a new browser or phone, and the web app signs you out after 12 hours without activity." },
          { h: "User access management", text: "Owners, managers, accountants, caretakers and property owners each see only what their role needs. Caretakers never see rent or payments." },
          { h: "Payment information", text: "Rent goes straight to your own Paybill, Till or bank account. Your M-Pesa (Daraja) keys are stored encrypted and are never shown again after you save them." },
          { h: "Data protection", text: "Each organisation’s data is kept apart at the database level. Payer phone numbers are shown with only the last three digits, and full ID numbers are never stored." },
          { h: "Privacy and your tenants", text: "Under Kenya’s Data Protection Act, 2019, you control your tenants’ data and Rentife processes it for you. Requests for a copy, correction or deletion are handled with you." },
          { h: "Keeping and deleting data", text: "You can export your records at any time, and for 30 days after you leave. Personal data is then deleted or anonymised within 90 days, except financial records that Kenyan tax law requires to be kept for five years." },
          { h: "Rentife staff access", text: "To run your account, our support team can see your plan, unit counts and team list. They can view your properties and payments in our admin console only while you allow it, for a period you choose, and each view is logged." },
          { h: "Platform security practices", text: "HTTPS everywhere with strict transport security, private file storage with links that expire after 10 minutes, an audit trail that can’t be edited, and a public status page." },
        ]}
      />

      <section id="trust-centre" aria-labelledby="trust-title" className="container-x scroll-mt-28 pt-24 sm:pt-32">
        <SplitHeading eyebrow="Trust centre" title="Documents, status and contacts">
          Everything you or your adviser may want to check before trusting us with your records.
        </SplitHeading>
        <ul className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {trustLinks.map((l) => (
            <li key={l.t} className="bg-white">
              <Link href={l.href} className="group block h-full p-6 hover:bg-cream-50">
                <span className="font-semibold text-plum-800 group-hover:underline">{l.t}</span>
                <span className="mt-1.5 block text-[0.9375rem] text-ink-600">{l.d}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-6 grid gap-6 rounded-2xl bg-plum-50 p-7 ring-1 ring-plum-100 sm:p-8 md:grid-cols-2">
          <div>
            <h3 className="font-semibold">Report a security concern</h3>
            <p className="mt-2 text-ink-600">Email <a href={`mailto:${placeholders.SUPPORT_EMAIL}?subject=Security`} className="font-medium text-plum-800 underline">{placeholders.SUPPORT_EMAIL}</a> with “Security” in the subject, or call <a href={`tel:${placeholders.SUPPORT_PHONE_TEL}`} className="font-medium text-plum-800 underline">{placeholders.SUPPORT_PHONE}</a>. Please don’t include passwords or M-Pesa PINs.</p>
          </div>
          <div>
            <h3 className="font-semibold">What we don’t claim</h3>
            <p className="mt-2 text-ink-600">Rentife has no independent security certification, such as ISO 27001, today. This page describes what is built into the product, and we will say so here if that changes.</p>
          </div>
        </div>
      </section>

      <FinalCta />
    </>
  );
}
