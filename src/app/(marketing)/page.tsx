import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  CheckCircle,
  ClipboardText,
  DeviceMobile,
  Eye,
  FileLock,
  Globe,
  HandCoins,
  Key,
  Lightning,
  MagnifyingGlass,
  Notebook,
  Receipt,
  ShieldCheck,
  Swap,
  Users,
  Vault,
  WarningCircle,
  XCircle,
} from "@phosphor-icons/react/dist/ssr";
import { pageMeta, SITE } from "@/lib/seo";
import { GUIDES } from "@/content/guides";
import { HeroProduct } from "@/components/home/HeroProduct";
import { ProductShowcase, type Shot } from "@/components/home/ProductShowcase";
import { PhoneTour } from "@/components/home/PhoneTour";
import { WALKTHROUGH } from "@/content/walkthrough";
import { fromRate, ksh, minimum } from "@/content/pricing";
import { PricingCards } from "@/components/PricingCards";
import { SectionHeading } from "@/components/primitives";
import { FinalCta } from "@/components/Sections";
import { testimonials } from "@/content/testimonials";
import { protectedPlain, scopeDoes, scopeDoesnt } from "@/content/trust";

export const metadata: Metadata = pageMeta({
  title: "Rentife | Property Management & Rent Collection in Kenya",
  description: "Property management and rent collection software for Kenyan landlords, agents and diaspora owners. Automatic M-Pesa matching, instant receipts and polite reminders.",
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

const shots: Shot[] = [
  { id: "payments", label: "M-Pesa reconciliation", title: "Only the unclear payments need you", text: "Most payments match by themselves. When a tenant forgets the account number, Rentife shows its best guesses and remembers your choice for next time.", src: "/product/payments.webp", alt: "Rentife Payments screen: money received this month, share matched automatically, and a review card for an M-Pesa payment with three suggested tenants" },
  { id: "payment", label: "Payments and receipts", title: "Every payment, fully traceable", text: "See exactly what M-Pesa sent, where the money went and the receipt issued for it, with a public page anyone can use to check a receipt.", src: "/product/payment.webp", alt: "Rentife payment detail: matched automatically, the M-Pesa transaction details, the unit it was applied to and the numbered receipt" },
  { id: "tenant", label: "Tenant management", title: "A clear statement for every tenant", text: "Balance owed, rent, tenancy dates and a running statement of charges, payments, credits and waivers.", src: "/product/tenant.webp", alt: "Rentife tenant page showing balance owed, unit, monthly rent and a statement of charges and payments" },
  { id: "statements", label: "Owner statements", title: "Owner statements in one click", text: "Rent collected, commission and approved expenses become a monthly statement, sent as a PDF. Rentife never moves the money.", src: "/product/statements.webp", alt: "Rentife Owners and statements screen with a monthly owner statement, commission and expenses" },
  { id: "portal", label: "Property dashboard", title: "Property owners see their own buildings", text: "A view-only dashboard for each owner: collection rate, what tenants owe, repairs and recent payments.", src: "/product/ownerportal.webp", alt: "Rentife property owner dashboard with a collection ring, amount owed by tenants and recent payments" },
  { id: "reports", label: "Reports", title: "Reports you can hand to anyone", text: "Collection rate by month, arrears ageing, occupancy and income by property, ready to print or export as CSV.", src: "/product/reports.webp", alt: "Rentife Reports screen with collection rate by month and arrears ageing tables" },
  { id: "utilities", label: "Water and power", title: "Meter readings become bills", text: "Caretakers record readings with photos, unusual readings are flagged, and charges are added to each tenant's invoice.", src: "/product/utilities.webp", alt: "Rentife Utilities screen with water and electricity rounds per property and recent meter readings" },
];

const solutions = [
  { who: "Landlords", t: "Know who has paid, at a glance.", d: "Automate payment tracking, receipts and tenant reminders.", href: "/for-landlords", photo: "/people/tile-landlord.webp", alt: "A Kenyan landlord checking rent payments on her phone", pos: "50% 30%" },
  { who: "Agents", t: "Manage properties professionally.", d: "Track collections, commissions, expenses and owner statements.", href: "/for-agents", photo: "/people/tile-agent.webp", alt: "A property agent reviewing statements on a laptop", pos: "50% 25%" },
  { who: "Diaspora owners", t: "Stay in control from anywhere.", d: "Monitor rental income, payments and property performance remotely.", href: "/for-diaspora-owners", photo: "/people/tile-diaspora.webp", alt: "A Kenyan property owner abroad checking rent on a laptop", pos: "45% 30%" },
  { who: "Property managers", t: "Manage every unit efficiently.", d: "Centralise property records, collections and tenant information.", href: "/for-agents", photo: "/people/tile-buildings.webp", alt: "Modern apartment buildings in Nairobi", pos: "50% 50%" },
];

const benefits = [
  { icon: Lightning, t: "Receipts in seconds", d: "Tenants get a numbered receipt as soon as their payment is matched, so there are no more \u201cdid you get my rent?\u201d calls." },
  { icon: CheckCircle, t: "Reminders that know who paid", d: "Reminders go out on your schedule and stop the moment a tenant pays." },
  { icon: Users, t: "Everyone sees only their part", d: "Owners, managers, caretakers and property owners each have their own view." },
];

const security = [
  { icon: HandCoins, t: "Payment data", d: "Rent goes to your own account. Rentife reads payment confirmations; it never holds or moves money." },
  { icon: Key, t: "Account security", d: "Owners and managers sign in with a password and an authenticator app, and get an email when a new device signs in." },
  { icon: Users, t: "Access controls", d: "Each role sees only what it needs. Caretakers never see rent or payments." },
  { icon: Eye, t: "Tenant information", d: "Payer phone numbers are masked to the last digits, and full ID numbers are never stored." },
  { icon: FileLock, t: "Financial records", d: "Payments and statement entries are never edited or deleted. Corrections are new, visible entries." },
  { icon: Vault, t: "Data privacy", d: "Each organisation's data is kept apart at the database level, under Kenya's Data Protection Act, 2019." },
];

const guideSlugs = ["automate-rent-collection-kenya", "m-pesa-rent-reconciliation", "diaspora-monitor-rental-property-kenya"];
const guideThumbs = ["/people/property-kasarani.webp", "/people/property-ruaka.webp", "/people/property-westlands.webp"];

export default function Home() {
  const guides = guideSlugs.map((s) => GUIDES.find((g) => g.slug === s)!).filter(Boolean);

  return (
    <>
      {/* 2 — Hero */}
      <section className="relative isolate overflow-hidden pb-16 pt-12 sm:pb-24 sm:pt-20">
        <div aria-hidden className="hero-wash absolute inset-0 -z-10" />
        <div className="container-x">
          <div className="mx-auto max-w-3xl text-center">
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3.5 py-1.5 text-[13px] font-medium text-ink-600 shadow-soft">
              <span className="h-1.5 w-1.5 rounded-full bg-pink-500" aria-hidden />
              <span className="hidden min-[400px]:inline">Property management and rent collection in Kenya</span>
              <span className="min-[400px]:hidden">Rent collection for Kenya</span>
            </p>
            <h1 className="display-1 mt-6 text-balance text-plum-800">Rent that reconciles itself.</h1>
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
        </div>
      </section>

      {/* Honest scope: Rentife tracks and reconciles; it does not make tenants pay. */}
      <section className="container-x py-20 sm:py-24">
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

      {/* 6 — Product showcase */}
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

      {/* 6b — Phone walkthrough of the guided tour */}
      <section id="tour" aria-labelledby="tour-title" className="scroll-mt-20 container-x py-20 sm:py-28">
        <div className="max-w-2xl">
          <p className="kicker">See it on a phone</p>
          <h2 id="tour-title" className="display-2 mt-3 text-balance">Take the two-minute tour</h2>
          <p className="mt-4 text-lg leading-relaxed text-ink-600">Follow one landlord through a month in Rentife, screen by screen: rent matched from M-Pesa, water and electricity worked out from the meter, the itemised bill each tenant receives, repairs, owner statements and reports. Tap any section to jump to it.</p>
        </div>
        <div className="mt-12"><PhoneTour /></div>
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
                <b className="text-ink-900">No money passes through Rentife.</b> Your subscription is the only payment you make to us, and it is billed separately.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 9 — Pricing */}
      <section className="container-x py-20 sm:py-28">
        <SectionHeading kicker={`From KSh ${fromRate} per occupied unit/month`} title="Professional Property Management. One Simple Price." center>
          Manage rent collection, payment reconciliation, tenant communication and property operations from one platform. Vacant units are free, and setup is free.
        </SectionHeading>
        <div className="mt-14">
          <PricingCards compact />
        </div>
        <p className="mt-8 text-center text-sm text-ink-600">
          Prices in Kenyan shillings, excluding VAT. Minimum {ksh(minimum)} a month.{" "}
          <Link href="/pricing#calculator" className="font-semibold text-plum-800 underline-offset-4 hover:underline">Work out your monthly cost</Link>
        </p>
      </section>

      {/* 10 — Customer trust: real testimonials only; until then, what landlords get on day one. */}
      <section className="bg-white py-20 sm:py-28">
        <div className="container-x">
          {testimonials.length > 0 ? (
            <>
              <SectionHeading kicker="Customers" title="What landlords say" />
              <div className="mt-12 grid gap-5 md:grid-cols-3">
                {testimonials.map((q) => (
                  <figure key={q.name} className="rounded-2xl border border-line bg-cream-50 p-7">
                    <blockquote className="text-lg leading-relaxed">&ldquo;{q.quote}&rdquo;</blockquote>
                    <figcaption className="mt-5 text-sm"><b>{q.name}</b><span className="text-ink-600"> · {q.role}</span></figcaption>
                  </figure>
                ))}
              </div>
            </>
          ) : (
            <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
              <div>
                <p className="kicker">What changes on day one</p>
                <h2 className="display-2 mt-3 text-balance">Less checking. More certainty.</h2>
                <p className="lead mt-4">Rentife is new, so there are no customer quotes here yet. We won’t invent any. Instead, here is exactly what you get from your first matched payment.</p>
                <Link href="/book-setup" className="btn btn-primary mt-7">Book a free setup <ArrowRight size={16} weight="bold" /></Link>
              </div>
              <ul className="grid gap-4">
                {benefits.map(({ icon: Icon, t, d }) => (
                  <li key={t} className="reveal flex gap-5 rounded-2xl border border-line bg-cream-50 p-6">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-plum-600 ring-1 ring-line"><Icon size={22} aria-hidden /></span>
                    <div>
                      <p className="text-lg font-medium">{t}</p>
                      <p className="mt-1 text-ink-600">{d}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* 11 — Security */}
      <section className="container-x py-20 sm:py-28">
        <SectionHeading kicker="Security" title="Careful with your money and your tenants' data">
          Built in from the start, not added later. Every point below works in Rentife today.
        </SectionHeading>
        <div className="mt-12 grid gap-5 md:grid-cols-2">
          {protectedPlain.map((g) => (
            <div key={g.who} className="reveal rounded-2xl bg-plum-50 p-7 ring-1 ring-plum-100">
              <p className="kicker">In plain terms</p>
              <h3 className="display-3 mt-1.5">{g.who}</h3>
              <ul className="mt-4 space-y-3">
                {g.points.map((t) => (
                  <li key={t} className="flex gap-3 text-ink-600"><ShieldCheck size={20} weight="fill" className="mt-0.5 shrink-0 text-plum-600" aria-hidden />{t}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-12 font-semibold">The technical detail</p>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {security.map(({ icon: Icon, t, d }) => (
            <li key={t} className="reveal rounded-2xl border border-line bg-white p-6 shadow-card">
              <Icon size={24} className="text-plum-600" aria-hidden />
              <p className="mt-4 font-semibold">{t}</p>
              <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink-600">{d}</p>
            </li>
          ))}
        </ul>
        <p className="mt-8">
          <Link href="/security" className="inline-flex items-center gap-1.5 font-semibold text-plum-800 hover:text-pink-700">
            Read how we protect you <ArrowRight size={16} weight="bold" />
          </Link>
        </p>
      </section>

      {/* 12 — Resources */}
      <section className="bg-white py-20 sm:py-28">
        <div className="container-x">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <SectionHeading kicker="Resources" title="Guides for Kenyan landlords" />
            <Link href="/guides" className="btn btn-outline shrink-0">All guides <ArrowRight size={16} /></Link>
          </div>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {guides.map((g, i) => (
              <Link key={g.slug} href={`/guides/${g.slug}`} className="reveal group flex flex-col overflow-hidden rounded-2xl border border-line bg-cream-50 transition-shadow hover:shadow-card">
                <div className="relative aspect-[16/10] overflow-hidden">
                  <Image src={guideThumbs[i]} alt="" fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <p className="kicker">{g.audience}</p>
                  <h3 className="mt-2 text-lg font-medium leading-snug group-hover:text-plum-800">{g.title}</h3>
                  <p className="mt-auto pt-5 text-sm text-ink-600">
                    <time dateTime={g.updated}>{new Date(g.updated).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</time> · {g.minutes} min read
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 13 — Final CTA */}
      <FinalCta text="Spend less time checking payments and more time growing your property portfolio." />
    </>
  );
}
