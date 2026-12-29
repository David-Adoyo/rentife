import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbs, pageMeta } from "@/lib/seo";
import { CheckCircle, WarningCircle, XCircle } from "@phosphor-icons/react/dist/ssr";
import { health } from "@/lib/health";

export const metadata: Metadata = pageMeta({ title: "System Status", description: "Live status of Rentife: payment processing, reminders, messages and the app.", path: "/status", absolute: false });
export const dynamic = "force-dynamic";
export const revalidate = 0;

const look = {
  operational: { icon: CheckCircle, text: "Operational", cls: "text-paid" },
  degraded: { icon: WarningCircle, text: "Slower than usual", cls: "text-[#8a5c0f]" },
  down: { icon: XCircle, text: "Not working", cls: "text-overdue" },
} as const;

/** Public status page (masterplan §13): checked live on every visit. Rent always goes straight to the landlord’s account, whatever this page says. */
export default async function Status() {
  const h = await health();
  const worst = h.components.some((c) => c.status === "down") ? "down" : h.components.some((c) => c.status === "degraded") ? "degraded" : "operational";
  const headline = worst === "operational" ? "Everything is working" : worst === "degraded" ? "Some things are slower than usual" : "Something isn’t working";
  const checked = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", dateStyle: "medium", timeStyle: "short" }).format(new Date(h.checkedAt));
  return (
    <section className="mx-auto max-w-3xl px-6 py-16 sm:py-24">
      <JsonLd data={breadcrumbs([["System status", "/status"]])} />
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-pink-700">Status</p>
      <h1 className="mt-3 text-4xl font-medium tracking-tight sm:text-5xl">{headline}</h1>
      <p className="mt-4 text-lg text-ink-600">Checked {checked} (Nairobi time). Refresh to check again.</p>
      <ul className="mt-10 divide-y divide-line rounded-[1.5rem] bg-white shadow-soft">
        {h.components.map((c) => {
          const L = look[c.status];
          return (
            <li key={c.name} className="flex items-start justify-between gap-4 px-6 py-5">
              <div><p className="font-medium">{c.name}</p><p className="mt-1 text-sm text-ink-600">{c.detail}</p></div>
              <p className={`flex shrink-0 items-center gap-1.5 text-sm font-medium ${L.cls}`}><L.icon size={20} weight="fill" aria-hidden />{L.text}</p>
            </li>
          );
        })}
      </ul>
      <p className="mt-8 text-ink-600">Whatever this page shows, tenants’ rent goes straight into the landlord’s own Paybill, Till or bank account: Rentife never holds it. If payment processing is slow, every payment is still recorded and will be matched and receipted as soon as it recovers.</p>
    </section>
  );
}
