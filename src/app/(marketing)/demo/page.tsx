import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbs, pageMeta } from "@/lib/seo";
import { FinalCta } from "@/components/Sections";
import { PhoneTour } from "@/components/home/PhoneTour";

export const metadata: Metadata = pageMeta({
  title: "Rentife Demo: M-Pesa Rent Matching on Real Screens",
  description: "See Rentife on real screens: an M-Pesa payment arrives, is matched to a tenant and receipted, then arrears, owner statements and reports. Sample data.",
  path: "/demo",
});

/** One rent payment followed through the product. Screens are the real app in our demo organisation (public/product). */
const steps = [
  { id: "received", t: "A tenant pays, and Rentife hears about it", d: "The tenant pays your Paybill or Till with their unit code as the account number. Safaricom notifies Rentife, and the money is already in your account.", img: "payment", alt: "A payment of KSh 15,500 in Rentife: what M-Pesa sent, the unit it was applied to and its receipt", look: "“What M-Pesa sent” keeps the original details, so you can always trace a payment back." },
  { id: "matched", t: "It is matched to the right tenant", d: "Rentife uses the account number, the payer’s phone and name, and the amount. When it is sure, it applies the payment to the oldest rent owed.", img: "tenant", alt: "A tenant’s page with balance owed, unit, monthly rent and a statement of charges and payments", look: "The tenant’s statement updates by itself: every charge, payment and credit, with a running balance." },
  { id: "review", t: "When it isn’t sure, it asks you", d: "A blank account number or a relative’s phone goes to a short review list with the likeliest tenants. You choose, split the payment, or mark it as not yours.", img: "payments", alt: "The Payments screen showing a payment with no account number and three suggested tenants", look: "Nothing is applied until you choose. Rentife remembers your choice for that phone next time." },
  { id: "receipt", t: "A numbered receipt is issued", d: "Each matched payment gets its own receipt number. Anyone can check that a receipt is genuine on a public page.", img: "receipt-check", alt: "The public receipt check page showing a valid receipt with its number, amount, date and property", look: "Useful when a tenant needs proof of payment, or you are shown a receipt you don’t recognise.", phone: true },
  { id: "arrears", t: "You see who owes, and for how long", d: "Collection rate by month, and arrears grouped by how late they are, so you know which conversation to have first.", img: "reports", alt: "The Reports screen with collection rate by month and arrears ageing", look: "Every report prints, or downloads as CSV for your accountant." },
  { id: "statements", t: "Owners get a monthly statement", d: "For buildings you manage for someone else: rent collected, less your commission and approved expenses, as a PDF. Rentife prepares the figures; you make the payout.", img: "statements", alt: "The Owners and statements screen with collected rent, commission, expenses and the amount to remit", look: "Expenses above a limit you set wait for the owner’s approval." },
  { id: "portfolio", t: "Many buildings, each owner sees only theirs", d: "Agencies run every building from one account. Each property owner can sign in to a view-only page for their own buildings.", img: "ownerportal", alt: "A property owner’s view of their own building: collection, amount owed and recent payments", look: "Managers can be limited to the properties they run, and caretakers never see rent." },
];

export default function Demo() {
  return (
    <>
      <JsonLd data={breadcrumbs([["Demo", "/demo"]])} />
      <section className="container-x pt-14 sm:pt-20">
        <p className="kicker">Product demo</p>
        <h1 className="display-1 mt-3 max-w-3xl text-balance text-plum-800">Follow one rent payment through Rentife</h1>
        <p className="lead mt-5 max-w-2xl">From the moment a tenant pays to the statement an owner receives. These are real screens from our demo account: the names, units and amounts are made up.</p>
        <ol className="mt-8 flex flex-wrap gap-2 text-sm">
          {steps.map((s, i) => (
            <li key={s.id}><a href={`#${s.id}`} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-white px-4 font-medium hover:border-plum-800"><span className="num text-pink-700">{i + 1}</span>{["Payment", "Matching", "Review", "Receipt", "Arrears", "Owner statements", "Many buildings"][i]}</a></li>
          ))}
        </ol>
      </section>

      <ol className="container-x space-y-20 pt-16 sm:space-y-28 sm:pt-24">
        {steps.map((s, i) => (
          <li key={s.id} id={s.id} className="grid scroll-mt-28 items-center gap-8 lg:grid-cols-[1fr_1.6fr] lg:gap-14">
            <div>
              <p className="num kicker">Step {i + 1}</p>
              <h2 className="display-3 mt-2 text-balance">{s.t}</h2>
              <p className="mt-4 text-lg leading-relaxed text-ink-600">{s.d}</p>
              <p className="mt-5 border-l-2 border-pink-500 pl-4 text-ink-600">{s.look}</p>
            </div>
            <figure>
              <Image src={`/product/${s.img}.webp`} alt={s.alt} width={s.phone ? 390 : 1366} height={s.phone ? 844 : 800}
                sizes={s.phone ? "300px" : "(min-width: 1024px) 700px, 100vw"}
                className={`h-auto rounded-2xl border border-line shadow-float ${s.phone ? "mx-auto w-full max-w-[280px]" : "w-full"}`} />
              <figcaption className="mt-3 text-center text-xs text-ink-600">Rentife demo account, sample data</figcaption>
            </figure>
          </li>
        ))}
      </ol>

      <section id="tour" aria-labelledby="tour-title" className="container-x scroll-mt-20 pt-24 sm:pt-32">
        <h2 id="tour-title" className="display-2">Or watch it on a phone</h2>
        <p className="mt-4 max-w-2xl text-lg text-ink-600">Two minutes, screen by screen. Prefer to try it yourself? <Link href="/signup" className="font-semibold text-plum-800 underline underline-offset-4">Create a free account</Link>, or ask us for a <Link href="/book-setup" className="inline-flex items-center gap-1 font-semibold text-plum-800 underline underline-offset-4">live walkthrough <ArrowRight size={14} aria-hidden /></Link></p>
        <div className="mt-12"><PhoneTour /></div>
      </section>
      <FinalCta title="See it with your own buildings." text="Book a free setup and we’ll bring in your units and tenants with you." />
    </>
  );
}
