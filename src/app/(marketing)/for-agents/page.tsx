import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbs, pageMeta } from "@/lib/seo";
import { GuideLinks, inlineLink, TopicGrid } from "@/components/SeoBlocks";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { FeatureRows, FinalCta, PageHero } from "@/components/Sections";

export const metadata: Metadata = pageMeta({
  title: "Property Management System for Agents in Kenya | Rentife",
  description: "A property management system for Kenyan letting agents: owner portfolios, M-Pesa reconciliation, automatic commission, owner statements and staff roles.",
  path: "/for-agents",
});

export default function ForAgents() {
  return (
    <>
      <JsonLd data={breadcrumbs([["For agents and property managers", "/for-agents"]])} />
      <PageHero
        eyebrow="Property management system for agents in Kenya"
        title="Many owners, one calm desk"
        scene="statement"
        tone="dusk"
        photo="/people/tile-agent.webp"
        position="50% 22%"
        text="Stop computing commission and remittances by hand. Rentife links every unit to its owner and does the maths every month."
      >
        <Link href="/book-setup" className="btn btn-primary">Book a free setup <ArrowRight size={16} weight="bold" /></Link>
      </PageHero>

      <section className="container-x pt-16 sm:pt-24">
        <FeatureRows
          rows={[
            {
              id: "portfolios",
              title: "Owner portfolios instead of spreadsheets",
              scene: "grid",
              tone: "plum",
              text: "Every unit is linked to an owner, so you can see one owner’s buildings or your whole book at a glance, with a collection rate per building.",
            },
            {
              id: "commission",
              title: "Commission and remittances, worked out for you",
              scene: "statement",
              tone: "pink",
              text: "Set commission as a percentage or a flat fee. Rentife deducts approved expenses and gives you the net remittance per owner, per month.",
            },
            {
              id: "statements",
              title: "Owner statements that answer the WhatsApps",
              scene: "letter",
              tone: "blush",
              text: "A polished monthly statement PDF, emailed to each owner and waiting in their own portal. Payment data comes straight from M-Pesa confirmations, so owners can trust it.",
            },
            {
              id: "roles",
              title: "Staff roles and an audit trail",
              scene: "audit",
              tone: "plum",
              text: "Give each team member the right access for the properties they look after. Every action is recorded in an audit trail that cannot be edited.",
              points: ["Managers, accountants (read-only plus exports) and caretakers", "Payment credentials changed only by people you allow", "Staff turnover without losing the history"],
            },
            {
              id: "maintenance",
              title: "Maintenance with proof",
              scene: "tasks",
              tone: "dusk",
              text: "Tickets with before and after photos and vendor invoices attached. Owners approve costs above a threshold you set, so disputes are settled before they start.",
            },
          ]}
        />
      </section>

      <TopicGrid
        eyebrow="For agencies, in detail"
        title="Rental portfolio management for Kenyan agents"
        intro={<>Everything an agency needs to run owners’ buildings month after month. See also {inlineLink("/guides/property-agents-rental-management-efficiency", "how agents can improve rental management efficiency")}.</>}
        topics={[
          { h: "Rental portfolio management", text: "Every building and unit belongs to an owner, with that owner’s commission terms, so statements, approvals and reports follow automatically." },
          { h: "Rent collection and payment reconciliation", text: <>Payments to each Paybill or Till are recorded and matched to tenants as they arrive, with a short review queue for the uncertain few. {inlineLink("/guides/m-pesa-rent-reconciliation", "How reconciliation works")}.</> },
          { h: "Tenant payment tracking", text: "Running statements for every tenant, arrears by age and a reminder schedule for each organisation (SMS and WhatsApp sending is coming soon)." },
          { h: "Owner statements and commission", text: "Commission worked out from rent actually received, approved expenses deducted and a PDF statement emailed to each owner on your statement day." },
          { h: "Multiple property oversight", text: "All your owners’ buildings on one screen, with collection, occupancy and repairs per property." },
          { h: "Rental performance reporting", text: "Collection rate, arrears ageing, occupancy, income by property and maintenance costs, each exportable as CSV." },
          { h: "Property administration", text: "Repairs with before-and-after photos, move-in and move-out inspections, deposits and water and power billing in one place." },
          { h: "Staff roles and an audit trail", text: <>Managers, accountants and caretakers see only what their role needs, and every important action is recorded. {inlineLink("/security", "Security at Rentife")}.</> },
        ]}
      />

      <GuideLinks title="Guides for agents" slugs={["property-agents-rental-management-efficiency", "managing-multiple-rental-properties", "m-pesa-rent-reconciliation", "how-to-choose-property-management-software-kenya", "accurate-rental-income-records", "reduce-rental-arrears-kenya"]} />

      <FinalCta title="Run every owner’s buildings from one place." />
    </>
  );
}
