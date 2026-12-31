import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  CheckCircle,
  ClipboardText,
  DeviceMobile,
  Globe,
  HandCoins,
  MagnifyingGlass,
  Notebook,
  Receipt,
  ShieldCheck,
  Swap,
  Vault,
  WarningCircle,
} from "@phosphor-icons/react/dist/ssr";
import { pageMeta, SITE } from "@/lib/seo";
import { HeroProduct } from "@/components/home/HeroProduct";
import { PhoneTour } from "@/components/home/PhoneTour";
import { WALKTHROUGH } from "@/content/walkthrough";
import { SectionHeading } from "@/components/primitives";
import { FinalCta } from "@/components/Sections";
import { testimonials } from "@/content/testimonials";
import { fromRate, ksh, minimum, monthlyPrice, trialLine } from "@/content/pricing";

export const metadata: Metadata = pageMeta({
  title: "Property Management & Rent Collection Software Kenya | Rentife",
  description: "Property management and rent collection software in Kenya for landlords, agents and diaspora owners: automatic M-Pesa matching, instant receipts and reminders.",
  path: "/",
});

const heroTrust = ["Your money never touches us", "Works with your existing Paybill or Till", "No app required for tenants", "Built for Kenya"];

const trust = [
  { icon: HandCoins, t: "Direct landlord payments", d: "Tenants pay into your own Paybill, Till or bank account." },
  { icon: Swap, t: "Automatic reconciliation", d: "Each M-Pesa payment is matched to the right tenant and unit." },
  { icon: Receipt, t: "Instant digital receipts", d: "A numbered receipt the moment the payment is matched." },
  { icon: DeviceMobile, t: "No tenant app", d: "Tenants pay the way they already do, from any phone." },
];

const problems = [
  { icon: Bell, t: "Asking around for who has paid", d: "Calls and messages every month just to find out where things stand." },
  { icon: MagnifyingGlass, t: "Checking M-Pesa messages by hand", d: "Scrolling statements to work out who paid what." },
  { icon: WarningCircle, t: "Payments on the wrong unit", d: "A missing or mistyped account number, and the books are off." },
  { icon: Notebook, t: "Missing payment records", d: "Notebooks and spreadsheets that never quite add up." },
  { icon: ClipboardText, t: "Late owner reports", d: "Statements put together days after the month closes." },
  { icon: Globe, t: "Managing from far away", d: "Relying on screenshots and phone calls to know what came in." },
];

const steps = [
  { n: "01", t: "Tenant pays", d: "Into your existing Paybill or Till, using their unit code as the account number. No app, no new habits." },
  { n: "02", t: "Rentife matches and receipts", d: "The payment is matched to the right tenant and unit, and a numbered receipt is issued. Anything unclear waits for you." },
  { n: "03", t: "You see everything", d: "Collection rate, arrears, owner statements and an estimate of your rental income tax to check, always up to date." },
];

/** What setting up involves, who does it and what to have ready (the same steps as the in-app guide). */
const setup = [
  { t: "Book your free setup", you: "Tell us your units and when to call.", we: "We call to plan it with you." },
  { t: "Connect your Paybill or Till", you: "Your number and its Daraja keys. No keys yet? We’ll show you how to get them.", we: "We connect it with you and test it. Rent still goes straight to you." },
  { t: "Bring in your records", you: "Your units, tenants and rents, in Excel or on paper.", we: "We import them and give every unit its payment code." },
  { t: "Start tracking rent", you: "Share the unit codes with your tenants.", we: "Payments are matched and receipted, and you see who still owes." },
];

const solutions = [
  { who: "Landlords", t: "Know who has paid, at a glance.", d: "Automate payment tracking, receipts and tenant reminders.", href: "/for-landlords", photo: "/people/tile-landlord.webp", alt: "A Kenyan landlord checking rent payments on her phone", pos: "50% 30%" },
  { who: "Agents", t: "Manage properties professionally.", d: "Track collections, commissions, expenses and owner statements.", href: "/for-agents", photo: "/people/tile-agent.webp", alt: "A property agent reviewing statements on a laptop", pos: "50% 25%" },
  { who: "Diaspora owners", t: "Stay in control from anywhere.", d: "Monitor rental income, payments and property performance remotely.", href: "/for-diaspora-owners", photo: "/people/tile-diaspora.webp", alt: "A Kenyan property owner abroad checking rent on a laptop", pos: "45% 30%" },
  { who: "Property managers", t: "Manage every unit efficiently.", d: "Centralise property records, collections and tenant information.", href: "/for-agents", photo: "/people/tile-buildings.webp", alt: "Modern apartment buildings in Nairobi", pos: "50% 50%" },
];




export default function Home() {
  return (
    <>
      {/* 2 — Hero */}
      <section className="relative isolate overflow-hidden pb-16 pt-12 sm:pb-24 sm:pt-20">
        <div aria-hidden className="hero-wash absolute inset-0 -z-10" />
        <div className="container-x">
          <div className="mx-auto max-w-3xl text-center">
            <h1 className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3.5 py-1.5 text-[13px] font-medium text-ink-600 shadow-soft">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-pink-500" aria-hidden />
              Property management and rent collection software in Kenya
            </h1>
            <p className="display-1 mt-6 text-balance text-plum-800">Rent that reconciles itself.</p>
            <p className="lead mx-auto mt-5 max-w-2xl text-balance">
              Automatic M-Pesa matching, instant receipts and effortless property management. See who has paid, and who hasn’t, without checking messages by hand.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/book-setup" className="btn btn-primary btn-lg">
                Book a free setup <ArrowRight size={16} weight="bold" />
              </Link>
              <Link href="/how-it-works" className="btn btn-outline btn-lg">
                Explore the platform
              </Link>
            </div>
            <p className="mt-4 text-sm text-ink-600">
              Prefer to set up on your own?{" "}
              <Link href="/signup" className="font-semibold text-plum-800 underline underline-offset-4 hover:text-pink-700">Create a free account</Link>
              {" "}and start with one building. No call needed.
            </p>
            <p className="mt-2 text-sm text-ink-600">
              Or <a href="#tour" className="font-semibold text-plum-800 underline underline-offset-4 hover:text-pink-700">watch the two-minute tour on a phone</a>.
            </p>
          </div>
          <ul className="mx-auto mt-8 flex max-w-md flex-col gap-2.5 text-sm text-ink-600 sm:max-w-none sm:flex-row sm:flex-wrap sm:justify-center sm:gap-x-7">
            {heroTrust.map((t) => (
              <li key={t} className="flex items-center gap-2 sm:whitespace-nowrap">
                <CheckCircle size={17} weight="fill" className="shrink-0 text-plum-600" aria-hidden />
                {t}
              </li>
            ))}
          </ul>
          <div className="mt-14 sm:mt-16">
            <HeroProduct />
          </div>
        </div>
      </section>

      {/* 3 — Trust indicators */}
      <section aria-label="Why landlords trust Rentife" className="border-y border-line bg-white">
        <ul className="container-x grid gap-px py-2 sm:grid-cols-2 lg:grid-cols-4">
          {trust.map(({ icon: Icon, t, d }) => (
            <li key={t} className="flex gap-4 px-1 py-6 lg:px-5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-plum-50 text-plum-600 ring-1 ring-plum-100">
                <Icon size={20} aria-hidden />
              </span>
              <div>
                <p className="font-semibold">{t}</p>
                <p className="mt-1 text-sm leading-relaxed text-ink-600">{d}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* 4 — The problem */}
      <section className="container-x py-20 sm:py-28">
        <SectionHeading kicker="The problem" title="Collecting rent shouldn't be a second job">
          Most landlords still reconcile rent the slow way: phone in one hand, notebook in the other.
        </SectionHeading>
        <ul className="reveal mt-12 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {problems.map(({ icon: Icon, t, d }) => (
            <li key={t} className="bg-white p-6 sm:p-7">
              <Icon size={24} className="text-pink-700" aria-hidden />
              <p className="mt-4 text-lg font-medium">{t}</p>
              <p className="mt-1.5 text-ink-600">{d}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* 5 — How it works */}
      <section className="bg-white py-20 sm:py-28">
        <div className="container-x">
          <SectionHeading kicker="How Rentife works" title="Three steps, then it runs by itself" center>
            Set up once, with our team or on your own. After that, every payment that comes in is matched and receipted for you.
          </SectionHeading>
          <ol className="relative mt-14 grid gap-5 md:grid-cols-3 md:gap-6">
            <span aria-hidden className="absolute left-[16%] right-[16%] top-7 hidden h-px bg-[linear-gradient(90deg,var(--color-plum-200)_50%,transparent_50%)] bg-[size:10px_1px] md:block" />
            {steps.map((s) => (
              <li key={s.n} className="reveal relative rounded-2xl border border-line bg-cream-50 p-7 md:text-center">
                <span className="num relative flex h-14 w-14 items-center justify-center rounded-2xl bg-plum-800 text-lg font-semibold text-white shadow-soft md:mx-auto">{s.n}</span>
                <p className="display-3 mt-6">{s.t}</p>
                <p className="mt-2.5 leading-relaxed text-ink-600">{s.d}</p>
              </li>
            ))}
          </ol>
          <p className="mt-10 text-center">
            <Link href="/how-it-works" className="inline-flex items-center gap-1.5 font-semibold text-plum-800 hover:text-pink-700">
              See the full walkthrough <ArrowRight size={16} weight="bold" />
            </Link>
          </p>
          <p className="mx-auto mt-6 max-w-2xl text-center text-sm text-ink-600">
            Rentife matches, receipts and reminds. Whether a tenant pays is still between you and your tenant.{" "}
            <Link href="/how-it-works#scope" className="font-semibold text-plum-800 underline underline-offset-4 hover:text-pink-700">What Rentife does and doesn’t do</Link>
          </p>
        </div>
      </section>

      {/* 6b — Phone walkthrough of the guided tour */}
      <section id="tour" aria-labelledby="tour-title" className="scroll-mt-20 container-x py-20 sm:py-28">
        <div className="max-w-2xl">
          <p className="kicker">See it on a phone</p>
          <h2 id="tour-title" className="display-2 mt-3 text-balance">Take the two-minute tour</h2>
          <p className="mt-4 text-lg leading-relaxed text-ink-600">Follow one landlord through a month in Rentife, screen by screen: rent matched from M-Pesa, water and electricity worked out from the meter, the itemised bill each tenant receives, repairs, owner statements and reports. Tap any section to jump to it.</p>
        </div>
        <div className="mt-12"><PhoneTour /></div>
        <p className="mt-10"><Link href="/demo" className="inline-flex items-center gap-1.5 font-semibold text-plum-800 hover:text-pink-700">See each step on real screens <ArrowRight size={16} weight="bold" /></Link></p>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
          "@context": "https://schema.org", "@type": "VideoObject", name: "Rentife guided tour on a phone",
          description: "A two-minute walkthrough of Rentife's guided tour in a demo account: M-Pesa payment matching, utility billing from meter readings, itemised rent and utility bills, repairs, owner statements, reports and the tenant's view.",
          thumbnailUrl: `${SITE}${WALKTHROUGH.poster}`, contentUrl: `${SITE}${WALKTHROUGH.src}`, uploadDate: WALKTHROUGH.recorded, duration: `PT${Math.floor(WALKTHROUGH.duration / 60)}M${WALKTHROUGH.duration % 60}S`,
        }) }} />
      </section>

      {/* 7 — Solutions */}
      <section className="container-x py-20 sm:py-28">
        <SectionHeading kicker="Solutions" title="Built for everyone who manages rent">
          Whether you own one building, manage dozens for clients or watch your property from abroad.
        </SectionHeading>
        <div className="mt-12 grid gap-5 sm:grid-cols-2">
          {solutions.map((s) => (
            <Link key={s.who} href={s.href} className="reveal group overflow-hidden rounded-2xl border border-line bg-white shadow-card transition-shadow hover:shadow-float">
              <div className="relative aspect-[16/9] overflow-hidden">
                <Image src={s.photo} alt={s.alt} fill sizes="(min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" style={{ objectPosition: s.pos }} />
              </div>
              <div className="flex items-end justify-between gap-6 p-6 sm:p-7">
                <div>
                  <p className="kicker">{s.who}</p>
                  <h3 className="display-3 mt-1.5">{s.t}</h3>
                  <p className="mt-2 text-ink-600">{s.d}</p>
                </div>
                <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line text-plum-800 transition-colors group-hover:border-plum-800 group-hover:bg-plum-800 group-hover:text-white">
                  <ArrowRight size={18} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 8 — Financial transparency */}
      <section className="px-3 sm:px-5">
        <div className="mx-auto max-w-[1320px] overflow-hidden rounded-[28px] bg-plum-50 py-20 ring-1 ring-plum-100 sm:py-24">
          <div className="container-x">
            <SectionHeading kicker="Financial transparency" title="Your money stays yours." center>
              Tenants pay straight into your own Paybill, Till or bank account. Rentife reads the payment confirmation to match, receipt and record it. We never hold, move or delay your rent.
            </SectionHeading>
            <ol className="reveal mt-14 grid gap-3 md:grid-cols-4 md:gap-0">
              {[
                { icon: DeviceMobile, t: "Tenant", d: "Pays by M-Pesa from any phone" },
                { icon: Vault, t: "Your Paybill or Till", d: "The money lands in your account, instantly", strong: true },
                { icon: Swap, t: "Rentife reconciliation", d: "Reads the confirmation and matches it to the unit" },
                { icon: Receipt, t: "Receipt and reports", d: "Tenant receipt, updated balances and statements" },
              ].map((n, i, all) => (
                <li key={n.t} className="relative flex items-center gap-4 md:flex-col md:px-4 md:text-center">
                  <span className={`relative z-10 flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl ${n.strong ? "bg-plum-800 text-white shadow-float" : "bg-white text-plum-800 shadow-card ring-1 ring-line"}`}>
                    <n.icon size={26} aria-hidden />
                  </span>
                  {i < all.length - 1 && <span aria-hidden className="absolute left-1/2 right-[-50%] top-8 hidden h-0.5 bg-plum-200 md:block" />}
                  <div className="md:mt-5">
                    <p className="font-semibold">{n.t}</p>
                    <p className="mt-1 text-sm text-ink-600">{n.d}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mx-auto mt-12 flex max-w-2xl items-start gap-3 rounded-xl bg-white p-4 text-sm leading-relaxed text-ink-600 ring-1 ring-line sm:p-5">
              <ShieldCheck size={22} weight="fill" className="shrink-0 text-paid" aria-hidden />
              <p>
                <b className="text-ink-900">No money passes through Rentife.</b> Your subscription is the only payment you make to us, and it is billed separately. <Link href="/security" className="font-semibold text-plum-800 underline underline-offset-4">How we protect your data</Link>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Getting started */}
      <section aria-labelledby="setup-title" className="container-x py-20 sm:py-28">
        <div className="max-w-2xl">
          <p className="kicker">Getting started</p>
          <h2 id="setup-title" className="display-2 mt-3 text-balance">We set it up with you, free</h2>
          <p className="mt-4 text-lg leading-relaxed text-ink-600">Four steps, and what each side does. You can also do it all on your own: the app guides you through.</p>
        </div>
        <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {setup.map((s, i) => (
            <li key={s.t} className="flex flex-col rounded-2xl border border-line bg-white p-6 shadow-card">
              <span className="num text-sm font-bold text-pink-700">Step {i + 1}</span>
              <p className="mt-2 text-lg font-medium">{s.t}</p>
              <p className="mt-4 text-sm font-semibold text-plum-800">You</p>
              <p className="mt-0.5 text-ink-600">{s.you}</p>
              <p className="mt-3 text-sm font-semibold text-plum-800">Rentife</p>
              <p className="mt-0.5 text-ink-600">{s.we}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Pricing in brief */}
      <section aria-labelledby="price-title" className="border-y border-line bg-white py-16 sm:py-20">
        <div className="container-x grid items-center gap-10 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
          <div>
            <p className="kicker">Pricing</p>
            <h2 id="price-title" className="display-2 mt-3 text-balance">From KSh {fromRate} per occupied unit a month</h2>
            <p className="mt-4 text-lg leading-relaxed text-ink-600">Vacant units are free, and the rate drops from 50 units. The minimum is {ksh(minimum)} a month, excluding VAT. {trialLine}.</p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link href="/pricing#calculator" className="btn btn-primary btn-lg">Work out your cost <ArrowRight size={16} weight="bold" /></Link>
              <Link href="/pricing" className="btn btn-outline btn-lg">See full pricing</Link>
            </div>
          </div>
          <table className="num w-full text-left">
            <caption className="pb-3 text-left text-sm text-ink-600">Examples, per month excluding VAT</caption>
            <thead className="sr-only"><tr><th scope="col">Occupied units</th><th scope="col">Cost</th></tr></thead>
            <tbody>
              {[10, 30, 60, 120].map((n) => (
                <tr key={n} className="border-t border-line"><th scope="row" className="py-3.5 font-normal text-ink-600">{n} occupied units</th><td className="py-3.5 text-right text-lg font-semibold">{ksh(monthlyPrice(n) ?? 0)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Customer quotes appear here once there are real ones (src/content/testimonials.ts). */}
      {testimonials.length > 0 && (
        <section className="bg-white py-20 sm:py-28">
          <div className="container-x">
            <SectionHeading kicker="Customers" title="What landlords say" />
            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {testimonials.map((q) => (
                <figure key={q.name} className="rounded-2xl border border-line bg-cream-50 p-7">
                  {q.benefit && <p className="mb-3 font-semibold text-plum-800">{q.benefit}</p>}
                  <blockquote className="text-lg leading-relaxed">&ldquo;{q.quote}&rdquo;</blockquote>
                  <figcaption className="mt-5 flex items-center gap-3 text-sm">{q.photo && <Image src={q.photo} alt="" width={40} height={40} className="h-10 w-10 rounded-full object-cover" />}<span><b>{q.name}</b><span className="text-ink-600"> · {q.role}{q.organisation ? `, ${q.organisation}` : ""}</span></span></figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 13 — Final CTA */}
      <FinalCta text="Spend less time checking payments and more time growing your property portfolio." />
    </>
  );
}
