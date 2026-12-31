import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbs, faqPage, pageMeta } from "@/lib/seo";
import { GuideLinks, inlineLink, TopicGrid } from "@/components/SeoBlocks";
import { Faq, FeatureRows, FinalCta, PageHero } from "@/components/Sections";
import { quoteFrom } from "@/content/pricing";

export const metadata: Metadata = pageMeta({
  title: "Software for Property Investment Companies in Kenya | Rentife",
  description: "Portfolio reporting, financial oversight and staff permissions for Kenyan property investment companies, institutional landlords and large portfolios.",
  path: "/for-institutional-landlords",
});

const who = [
  { t: "Real estate investment companies", d: "Collections, arrears and occupancy across every asset, reported the same way each month." },
  { t: "Owners of large residential portfolios", d: "Many buildings and hundreds of units on one screen, without a spreadsheet per building." },
  { t: "Property investment partnerships", d: "Each partner or owner sees their own properties and statements in the owner portal." },
  { t: "Commercial property managers", d: "Shops, offices and mixed-use buildings alongside residential, with monthly rent tracked per unit." },
];

const faqs = [
  { q: "How is a large portfolio priced?", a: `Portfolios of ${quoteFrom ?? 200} or more occupied units get a custom quotation. Setup and data migration are free, and you only ever pay for occupied units.` },
  { q: "Does Rentife hold our rent collections?", a: "No. Tenants pay into your own Paybill, Till or bank account. Rentife reads the payment confirmations, matches them to tenants and keeps the records. It never receives or holds rent." },
  { q: "Can partners or investors see their own properties?", a: "Yes. Each property can belong to an owner. Owners you invite get their own portal showing only their properties, with monthly statements, and can approve expenses above a limit you set." },
  { q: "Does it work for commercial property?", a: "Properties can be residential, commercial or mixed-use, and each unit has its own monthly rent, charges and statement. Rentife tracks rent and payments; it does not manage service charge budgets or lease accounting." },
  { q: "Can different teams see different properties?", a: "Yes. Managers can be limited to the properties they run, accountants get read-only access with exports, and caretakers never see amounts. Only owners of the account can change who has access." },
  { q: "Can we get our data into our own finance systems?", a: "Yes. Every report, payments and tax figures export as CSV at any time, and statements and receipts download as PDF." },
  { q: "How do you handle personal data?", a: "Rentife acts as your data processor under the Kenya Data Protection Act, 2019, with a written Data Processing Agreement that every customer accepts, listing every sub-processor and how breaches are reported." },
];

export default function ForInvestmentCompanies() {
  return (
    <>
      <JsonLd data={[breadcrumbs([["Property investment companies and institutional landlords", "/for-institutional-landlords"]]), faqPage(faqs)]} />
      <PageHero
        eyebrow="Software for property investment companies and institutional landlords in Kenya"
        title="Your whole portfolio, accounted for every month"
        scene="grid"
        tone="plum"
        photo="/people/tile-buildings.webp"
        position="50% 40%"
        text="Portfolio-level reporting, financial oversight and staff permissions for investment companies, partnerships, large residential portfolios and commercial property managers. Rent goes straight to your own accounts."
      >
        <Link href="/book-setup?for=portfolio" className="btn btn-primary">Request a portfolio proposal <ArrowRight size={16} weight="bold" /></Link>
        <a href="#questions" className="btn btn-outline">Common questions</a>
      </PageHero>

      <section aria-labelledby="who" className="container-x pt-16 sm:pt-24">
        <h2 id="who" className="display-2">Who it’s for</h2>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {who.map((w) => (
            <li key={w.t} className="rounded-[1.5rem] bg-white p-6 shadow-soft">
              <p className="text-lg font-medium text-plum-800">{w.t}</p>
              <p className="mt-2 text-ink-600">{w.d}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="container-x pt-24 sm:pt-32">
        <FeatureRows
          rows={[
            { id: "reporting", title: "Portfolio-level reporting", scene: "grid", tone: "plum",
              text: "See the whole portfolio or drill into one building, from figures built from matched payments rather than manual entries.",
              points: ["Collection rate by month", "Arrears ageing, by how late each balance is", "Occupancy and income by property", "Tenant payment punctuality, utilities consumption and maintenance costs", "Every report printable and exportable as CSV"] },
            { id: "oversight", title: "Financial oversight", scene: "statement", tone: "pink",
              text: "Know what came in, where it went and who approved what.",
              points: ["Rent paid straight into your own Paybill, Till or bank account", "Every M-Pesa payment matched to a tenant and unit, with numbered receipts", "Uncertain payments held for review, never guessed", "Owner statements with commission and approved expenses deducted", "Expenses above a limit you set need the owner’s approval", "An audit trail of important actions that can’t be edited"] },
            { id: "operations", title: "Operational efficiency", scene: "tasks", tone: "blush",
              text: "Take the routine work off your team so they can manage by exception.",
              points: ["Automatic payment matching and receipts", "Polite reminders that stop when a tenant pays", "Itemised monthly bills with water from caretakers’ meter readings", "Repairs with photos and invoices, inspections and deposits in one place", "Tenants check balances and receipts in a portal, with no app to install"] },
            { id: "permissions", title: "Staff permissions", scene: "audit", tone: "dusk",
              text: "Give each person exactly the access their role needs, and nothing more.",
              points: ["Managers limited to the properties they run", "Accountants with read-only access and exports", "Caretakers who log readings and repairs but never see amounts", "Owners and partners in their own portal, seeing only their properties", "Two-step sign-in for account owners and managers"] },
          ]}
        />
      </section>

      <TopicGrid
        eyebrow="In detail"
        title="Built for large and multi-owner portfolios"
        intro={<>How Rentife handles the things that matter at scale. See also {inlineLink("/security", "how Rentife protects your data")} and {inlineLink("/how-it-works", "how payment matching works")}.</>}
        topics={[
          { h: "Many properties, one view", text: "Every building on one screen, with drill-down to a unit and its full payment history." },
          { h: "Residential, commercial and mixed-use", text: "Each property is set as residential, commercial or mixed-use, and every unit keeps its own rent, charges and statement." },
          { h: "Owners and partners", text: "Link each property to its owner. Statements, commission and approvals follow automatically, and each owner sees only their own properties." },
          { h: "One Paybill, every unit traced", text: "Tenants pay using their unit code as the account number, so every payment is traced to a property and unit." },
          { h: "Data protection", text: <>A Data Processing Agreement under the Kenya Data Protection Act, 2019, with every sub-processor listed. {inlineLink("/legal/dpa", "Read the DPA")}.</> },
          { h: "Exports and records", text: "CSV exports of every report, payments and tax figures, and PDF statements and receipts, whenever you need them." },
        ]}
      />

      <section id="questions" className="container-x scroll-mt-28 pt-24 sm:pt-32">
        <h2 className="display-2 mb-10">Questions from investment companies and institutional landlords</h2>
        <Faq items={faqs} />
      </section>

      <GuideLinks title="Guides for large portfolios" slugs={["managing-multiple-rental-properties", "accurate-rental-income-records", "how-to-choose-property-management-software-kenya"]} />

      <FinalCta title="See your whole portfolio in one place." text="Tell us the size of your portfolio and how you report today. We’ll come back with a quotation and a setup plan." cta="Request a portfolio proposal" href="/book-setup?for=portfolio" />
    </>
  );
}
