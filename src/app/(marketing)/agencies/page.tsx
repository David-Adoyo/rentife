import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle } from "@phosphor-icons/react/dist/ssr";
import { pageMeta } from "@/lib/seo";
import { Eyebrow } from "@/components/primitives";
import { BookSetupForm } from "../book-setup/BookSetupForm";
import { fromRate, lowestRate } from "@/content/pricing";

/**
 * Agency acquisition campaign landing page (ads, WhatsApp and email outreach link here with utm tags).
 * Not indexed: /for-agents is the page that ranks; this one converts campaign traffic. Leads are tagged "agency-campaign".
 */
export const metadata: Metadata = pageMeta({
  title: "Rentife for Letting Agencies: Free Portfolio Setup",
  description: "Letting agencies: move your owners, buildings and tenants onto Rentife with a free setup. M-Pesa matching, commission and owner statements worked out for you.",
  path: "/agencies",
  absolute: false,
  noindex: true,
});

const steps = [
  { t: "Send us your current sheets", d: "Owners, buildings, units, tenants and balances, in whatever Excel or format you use today." },
  { t: "We import your book with you", d: "On a call, we load your portfolio, set each owner’s commission and connect your Paybill. Free." },
  { t: "Your first month runs itself", d: "Payments match as they arrive, tenants get receipts, and owner statements are ready on your statement day." },
];

export default function Agencies() {
  return (
    <>
      <section className="container-x pb-16 pt-14 sm:pt-20">
        <div className="grid gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-20">
          <div>
            <Eyebrow as="h1">For letting agencies and property managers in Kenya</Eyebrow>
            <p className="display-1 mt-4 text-balance">Your whole book, set up for free</p>
            <p className="mt-6 max-w-lg text-lg text-ink-600">
              Stop reconciling M-Pesa messages and building owner statements by hand. We move your owners, buildings and tenants onto Rentife with you, at no cost.
            </p>
            <ul className="mt-8 space-y-4 text-lg">
              {[
                "Every unit linked to its owner, with that owner’s commission terms",
                "M-Pesa payments matched to tenants as they arrive",
                "Commission, approved expenses and remittance worked out per owner",
                "Owner statements emailed and waiting in each owner’s portal",
                "Staff roles, and an audit trail that can’t be edited",
              ].map((t) => (
                <li key={t} className="flex gap-3"><CheckCircle size={24} weight="fill" className="mt-0.5 shrink-0 text-pink-700" aria-hidden />{t}</li>
              ))}
            </ul>
            <p className="mt-8 text-ink-600">
              From KSh {fromRate} per occupied unit a month, down to KSh {lowestRate} for larger books, and a custom quote from 200 units. Vacant units are free and rent goes straight to your own Paybill. <Link href="/pricing" className="font-medium text-plum-800 underline">See pricing</Link> · <Link href="/for-agents" className="font-medium text-plum-800 underline">More for agents</Link>
            </p>
          </div>
          <div>
            <p className="mb-4 text-lg font-medium">Book your free agency setup</p>
            <BookSetupForm source="agency-campaign" />
          </div>
        </div>
      </section>
      <section className="container-x pb-24">
        <h2 className="display-2">How the move works</h2>
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.t} className="rounded-[1.5rem] bg-white p-6 shadow-soft">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-plum-800 font-semibold text-white">{i + 1}</span>
              <p className="mt-4 text-lg font-medium">{s.t}</p>
              <p className="mt-2 text-ink-600">{s.d}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
