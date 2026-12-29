import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbs, pageMeta } from "@/lib/seo";
import { GuideLinks, inlineLink, TopicGrid } from "@/components/SeoBlocks";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { FeatureRows, FinalCta, PageHero } from "@/components/Sections";

export const metadata: Metadata = pageMeta({
  title: "Diaspora Property Management in Kenya | Rentife",
  description: "Diaspora property management in Kenya: rent paid by M-Pesa into your own account, every payment visible in real time, monthly statements and expense approvals.",
  path: "/for-diaspora-owners",
});

export default function ForDiaspora() {
  return (
    <>
      <JsonLd data={breadcrumbs([["For diaspora owners", "/for-diaspora-owners"]])} />
      <PageHero
        eyebrow="Diaspora property management in Kenya"
        title="See every shilling from anywhere"
        scene="ring"
        tone="pink"
        photo="/people/tile-diaspora.webp"
        position="50% 28%"
        text="No more relying on relatives or waiting for your agent to reply. Check your buildings whenever you like, from wherever you live."
      >
        <Link href="/book-setup" className="btn btn-primary">Book a free setup <ArrowRight size={16} weight="bold" /></Link>
      </PageHero>

      <section className="container-x pt-16 sm:pt-24">
        <FeatureRows
          rows={[
            {
              id: "dashboard",
              title: "Your own owner dashboard",
              scene: "feed",
              tone: "plum",
              text: "A read-only, real-time view of payments, arrears and occupancy for your units. Payment data comes straight from M-Pesa confirmations, not typed in by your agent, with a full audit trail behind it.",
            },
            {
              id: "statements",
              title: "A monthly statement you can rely on",
              scene: "statement",
              tone: "blush",
              text: "Gross rent collected, commission, approved expenses and net remittance, in a clear PDF emailed to you and kept in your portal. You approve expenses above the threshold you set.",
            },
            {
              id: "tax",
              title: "Non-resident tax information",
              scene: "tax",
              tone: "dusk",
              text: "Mark yourself as non-resident and the tax centre shows the non-resident rate held in its settings and a summary for each period. It is an estimate from the rent recorded in Rentife, not tax advice, and it doesn’t file for you. Non-resident rules are complex: confirm your position with KRA or a tax adviser.",
            },
          ]}
        />
      </section>

      <TopicGrid
        eyebrow="From abroad, in detail"
        title="Remote property management you can trust"
        intro={<>For Kenyans in the UK, the US, the Gulf and elsewhere who own rental property at home. Read {inlineLink("/guides/diaspora-monitor-rental-property-kenya", "how to manage rental property in Kenya from abroad")}.</>}
        topics={[
          { h: "M-Pesa rent collection into your account", text: "Tenants pay by M-Pesa into a Paybill or Till in your name. Rentife never touches the money; it only reads the payment confirmations." },
          { h: "Rental income visibility", text: "See each payment as it arrives, with the tenant, unit and amount, and how much of the month’s rent has come in." },
          { h: "Remote rental payment tracking", text: "Who has paid, who owes and for how long, for every unit, wherever you are and in any time zone." },
          { h: "Transparent rental records", text: <>Payments and statements can’t be edited, only corrected with visible adjustments, so the record you see is the record. {inlineLink("/guides/accurate-rental-income-records", "Keeping accurate records")}.</> },
          { h: "Monthly owner statements", text: "Rent received, arrears, approved expenses, any commission and the amount sent to you, as a PDF each month." },
          { h: "Approve expenses from abroad", text: "Repairs above your limit wait for your approval in your owner portal, with the reason and photos." },
          { h: "Works with your agent or family", text: <>Whoever manages your building, you get your own view. Agents can run Rentife for you; see {inlineLink("/for-agents", "Rentife for agents")}.</> },
          { h: "Tax information", text: <>Resident and non-resident landlords are taxed differently in Kenya. Rentife keeps the monthly figures; check your position with KRA or an adviser. {inlineLink("/guides/monthly-rental-income-tax-kenya", "Rental income tax")}.</> },
        ]}
      />

      <GuideLinks title="Guides for diaspora owners" slugs={["diaspora-monitor-rental-property-kenya", "accurate-rental-income-records", "managing-multiple-rental-properties", "monthly-rental-income-tax-kenya", "how-to-choose-property-management-software-kenya", "manage-rental-properties-nairobi"]} />

      <FinalCta title="Know exactly what your property earns." />
    </>
  );
}
