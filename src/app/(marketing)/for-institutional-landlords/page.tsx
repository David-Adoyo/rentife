import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbs, faqPage, pageMeta } from "@/lib/seo";
import { GuideLinks, inlineLink, TopicGrid } from "@/components/SeoBlocks";
import { Faq, FeatureRows, FinalCta, PageHero } from "@/components/Sections";
import { quoteFrom } from "@/content/pricing";

export const metadata: Metadata = pageMeta({
  title: "Property Management Software for Institutional Landlords | Rentife",
  description: "Rent collection and portfolio management for Kenyan institutional landlords: M-Pesa reconciliation, role-based access, audit trail, owner reports and exports.",
  path: "/for-institutional-landlords",
});

const faqs = [
  { q: "How is a large portfolio priced?", a: `Portfolios of ${quoteFrom ?? 200} or more occupied units get a custom quotation. Setup and data migration are free, and you only ever pay for occupied units.` },
  { q: "Does Rentife hold our rent collections?", a: "No. Tenants pay into your own Paybill, Till or bank account. Rentife reads the payment confirmations, matches them to tenants and keeps the records. It never receives or holds rent." },
  { q: "Can different teams see different properties?", a: "Yes. A manager can be limited to the properties they look after, accountants get read-only access with exports, and caretakers never see amounts. Only owners can change who has access." },
  { q: "Can we get our data out?", a: "Yes. Payments, reports and tax figures export as CSV at any time, and statements and receipts download as PDF. If you leave, your records stay available to view and export." },
  { q: "How do you handle personal data?", a: "Rentife acts as your data processor under the Kenya Data Protection Act, 2019, with a written Data Processing Agreement that every customer accepts. It lists every sub-processor and how breaches are reported." },
  { q: "Can you help us move from spreadsheets or another system?", a: "Yes. Book a setup and our team imports your properties, units and tenants with you and connects your Paybill, at no cost." },
];

export default function ForInstitutionalLandlords() {
  return (
    <>
      <JsonLd data={[breadcrumbs([["For institutional landlords", "/for-institutional-landlords"]]), faqPage(faqs)]} />
      <PageHero
        eyebrow="Property management software for institutional landlords in Kenya"
        title="Every unit accounted for, every month"
        scene="audit"
        tone="plum"
        photo="/people/tile-buildings.webp"
        position="50% 40%"
        text="For pension schemes, SACCOs, developers, estates and organisations with staff housing: collections, arrears and occupancy across every property, with the controls and records your board and auditors expect."
      >
        <Link href="/book-setup" className="btn btn-primary">Book a free setup <ArrowRight size={16} weight="bold" /></Link>
        <a href="#questions" className="btn btn-outline">Common questions</a>
      </PageHero>

      <section className="container-x pt-16 sm:pt-24">
        <FeatureRows
          rows={[
            { id: "control", title: "Collections you can account for", scene: "feed", tone: "plum",
              text: "Rent goes straight to your institution’s own Paybill, Till or bank account. Rentife matches each M-Pesa payment to the right tenant and unit, receipts it and keeps a running statement, so the books reconcile without a team checking messages by hand." },
            { id: "access", title: "Access that follows your structure", scene: "audit", tone: "pink",
              text: "Give each person only what their job needs.",
              points: ["Managers limited to the properties they run", "Accountants with read-only access and exports", "Caretakers who log readings and repairs but never see amounts", "Two-step sign-in for owners and managers"] },
            { id: "audit", title: "An audit trail that can’t be edited", scene: "statement", tone: "blush",
              text: "Payment reassignments, access changes, settings and other important actions are recorded with who did it and when. The record can’t be changed or deleted, which is what auditors look for." },
            { id: "reporting", title: "Portfolio reporting for management and boards", scene: "grid", tone: "dusk",
              text: "Collection rate, arrears by age, occupancy, income by property and maintenance costs, across the whole portfolio or one building, each exportable as CSV for your own finance systems." },
            { id: "operations", title: "Operations with evidence", scene: "tasks", tone: "plum",
              text: "Repairs with photos and vendor invoices, move-in and move-out inspections, deposits, and water billed from caretakers’ meter readings, all in one place and attached to the unit’s history." },
          ]}
        />
      </section>

      <TopicGrid
        eyebrow="In detail"
        title="Built for large rental portfolios"
        intro={<>How Rentife handles the things that matter at scale. See also {inlineLink("/security", "how Rentife protects your data")} and {inlineLink("/how-it-works", "how payment matching works")}.</>}
        topics={[
          { h: "Many properties, one view", text: "Every building on one screen, with drill-down to a unit and its full payment history." },
          { h: "One Paybill, every unit traced", text: "Tenants pay one Paybill or Till using their unit code as the account number, so every payment is traced to a property and unit." },
          { h: "Clear tenant bills", text: "Rent, each utility with its readings and rate, and other charges listed on one monthly bill, with reminders that stop when the tenant pays." },
          { h: "Tenant self-service", text: "Tenants see their balance, statements and receipts in a secure portal, with no app to install." },
          { h: "Data protection", text: <>A Data Processing Agreement under the Kenya Data Protection Act, 2019, with every sub-processor listed. {inlineLink("/legal/dpa", "Read the DPA")}.</> },
          { h: "Exports and records", text: "CSV exports of payments, reports and tax figures, and PDF statements and receipts, whenever you need them." },
        ]}
      />

      <section id="questions" className="container-x scroll-mt-28 pt-24 sm:pt-32">
        <h2 className="display-2 mb-10">Questions from institutional landlords</h2>
        <Faq items={faqs} />
      </section>

      <GuideLinks title="Guides for large portfolios" slugs={["managing-multiple-rental-properties", "accurate-rental-income-records", "how-to-choose-property-management-software-kenya"]} />

      <FinalCta title="See your whole portfolio in one place." text="Book a free setup and we’ll import your properties with you and connect your Paybill." />
    </>
  );
}
