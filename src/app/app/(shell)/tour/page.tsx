import type { Metadata } from "next";
import Link from "next/link";
import { appContext } from "@/lib/app/context";
import { Card, PageHeader } from "@/components/app/ui";
import { TourLink } from "@/components/app/TourBar";
import { TRACKS, trackById, type TrackId } from "@/content/tour";
import { buildBill, monthName } from "@/core/bill";
import { portalLink } from "@/lib/portal/link";

export const metadata: Metadata = { title: "Guided tour" };

const DEFAULT: Record<string, TrackId> = { owner: "landlord", accountant: "landlord", manager: "manager", caretaker: "caretaker", passive_owner: "owner" };
const kes = (c: number) => `KSh ${(c / 100).toLocaleString("en-KE", { maximumFractionDigits: 0 })}`;

export default async function Tour({ searchParams }: { searchParams: Promise<{ track?: string; done?: string }> }) {
  const { supabase, org, role, can } = await appContext();
  const sp = await searchParams;
  const track = trackById(sp.track) ?? trackById(DEFAULT[role])!;
  const { data: o } = await supabase.from("organisations").select("is_demo").eq("id", org.id).maybeSingle();
  const demo = !!o?.is_demo;

  // A real example of the monthly bill: the tenant with the most lines on the next bill.
  let example: { name: string; unit: string; tenantId: string; version: number; due: string; bill: ReturnType<typeof buildBill>; message: string | null } | null = null;
  if (can.seeMoney) {
    const { data: next } = await supabase.from("charge_balances").select("due_date").eq("org_id", org.id).gt("outstanding", 0).order("due_date", { ascending: false }).limit(1).maybeSingle();
    if (next?.due_date) {
      const due = String(next.due_date);
      const { data: rows } = await supabase.from("charge_balances").select("tenancy_id, charge_type, period, outstanding, description, source, due_date").eq("org_id", org.id).gt("outstanding", 0).lte("due_date", due).limit(500);
      const { data: types } = await supabase.from("charge_types").select("code, name").eq("org_id", org.id);
      const name = new Map((types ?? []).map((t) => [t.code as string, t.name as string]));
      const by = new Map<string, NonNullable<typeof rows>>();
      for (const r of rows ?? []) by.set(r.tenancy_id as string, [...(by.get(r.tenancy_id as string) ?? []), r]);
      const best = [...by.entries()].sort((a, b) => new Set(b[1].map((x) => x.charge_type)).size - new Set(a[1].map((x) => x.charge_type)).size
        || Number(b[1].some((x) => x.source === "meter")) - Number(a[1].some((x) => x.source === "meter")))[0];
      if (best) {
        const bill = buildBill(best[1].map((r) => ({ charge_type: r.charge_type as string, type_name: name.get(r.charge_type as string), period: r.period as string,
          outstanding: Number(r.outstanding), description: r.description as string, source: r.source as string, due_date: String(r.due_date) })), due);
        const { data: t } = await supabase.from("tenancies").select("tenant_id, units(unit_code), tenants(full_name, portal_link_version)").eq("id", best[0]).maybeSingle();
        const { data: msg } = await supabase.from("message_outbox").select("body").eq("tenancy_id", best[0]).eq("kind", "reminder").not("body", "is", null).order("created_at", { ascending: false }).limit(1).maybeSingle();
        const tenant = t?.tenants as unknown as { full_name: string; portal_link_version: number } | null;
        const unit = t?.units as unknown as { unit_code: string } | null;
        if (t && tenant && unit) example = { name: tenant.full_name, unit: unit.unit_code, tenantId: t.tenant_id as string, version: Number(tenant.portal_link_version ?? 1), due, bill, message: (msg?.body as string) ?? null };
      }
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader eyebrow={org.name} title="Guided tour" />
      <p className="-mt-4 max-w-2xl text-ink-600">New to Rentife? Pick who you are and follow the steps. Each one opens the real screen, says what to look at and why it saves you time or money. A bar at the bottom of the screen takes you to the next step.</p>

      {sp.done && <p className="rounded-2xl bg-paid/10 px-5 py-3 text-sm text-paid">That's the whole tour. Pick another role below to see Rentife through their eyes.</p>}
      {demo && (
        <p className="rounded-2xl bg-plum-100 px-5 py-4 text-sm text-plum-900">
          <b>This is a demo account.</b> {org.name} is filled with made-up tenants, payments and repairs so you can try every screen. Nothing here sends a real SMS, WhatsApp or email: messages show as “Simulated (demo)”. Click anything.
        </p>
      )}

      <nav aria-label="Choose a tour" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {TRACKS.map((t) => (
          <Link key={t.id} href={`/app/tour?track=${t.id}`} aria-current={t.id === track.id ? "page" : undefined}
            className={`rounded-[1.25rem] p-4 shadow-soft ring-1 transition ${t.id === track.id ? "bg-plum-800 text-white ring-plum-800" : "bg-white text-ink-900 ring-line hover:ring-plum-300"}`}>
            <span className="block font-medium">{t.label}</span>
            <span className={`mt-1 block text-sm ${t.id === track.id ? "text-white/80" : "text-ink-600"}`}>{t.who}</span>
          </Link>
        ))}
      </nav>

      <Card>
        <p className="text-xs font-medium uppercase tracking-wide text-pink-700">{track.label} · {track.steps.length} steps</p>
        <h2 className="mt-1 text-xl font-medium">{track.promise}</h2>
        <TourLink track={track.id} i={0} href={track.steps[0].href} className="btn btn-primary mt-4 inline-flex">Start the tour</TourLink>
        <ol className="mt-6 divide-y divide-line">
          {track.steps.map((s, i) => (
            <li key={`${s.href}-${i}`} className="grid gap-2 py-4 sm:grid-cols-[2.5rem_1fr_auto] sm:items-start">
              <span className="num flex h-8 w-8 items-center justify-center rounded-full bg-plum-100 text-sm font-semibold text-plum-800">{i + 1}</span>
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-wide text-ink-600">{s.screen}</p>
                <p className="font-medium">{s.title}</p>
                <p className="mt-1 text-sm text-ink-700">{s.what}</p>
                <p className="mt-1 text-sm text-ink-700"><b className="font-medium text-plum-800">Why it matters:</b> {s.value}</p>
                {demo && s.demo && <p className="mt-2 rounded-lg bg-cream-100 px-3 py-2 text-sm text-ink-700"><b className="font-medium">Try it in the demo:</b> {s.demo}</p>}
              </div>
              <TourLink track={track.id} i={i} href={s.href} className="btn btn-outline h-10 min-h-10 justify-self-start px-4 text-sm">Open {s.screen}</TourLink>
            </li>
          ))}
        </ol>
      </Card>

      {example && (
        <Card>
          <h2 className="text-lg font-medium">How a tenant's monthly bill is made</h2>
          <p className="mt-1 text-sm text-ink-600">Rent, plus each utility worked out from the meter (units used × the rate per unit), plus fixed monthly charges, plus anything still owed. This is {example.name}'s {monthName(example.due)} bill for {example.unit}, due {new Date(`${example.due}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" })}.</p>
          <table className="mt-4 w-full max-w-xl text-sm">
            <tbody className="divide-y divide-line">
              {example.bill.lines.map((l, i) => (
                <tr key={i}><td className="py-2 pr-4">{l.label}{l.detail && <span className="block text-xs text-ink-600">{l.detail}</span>}</td><td className="num py-2 text-right">{kes(l.amount)}</td></tr>
              ))}
              <tr className="font-semibold"><td className="py-2 pr-4">Total to pay</td><td className="num py-2 text-right">{kes(example.bill.total)}</td></tr>
            </tbody>
          </table>
          <h3 className="mt-6 text-sm font-medium">The SMS the tenant receives 3 days before the due date</h3>
          <p className="mt-2 max-w-xl rounded-2xl rounded-tl-sm bg-cream-100 px-4 py-3 text-sm text-ink-800 [overflow-wrap:anywhere]">
            {example.message ?? `Hi ${example.name.split(" ")[0]}, your ${monthName(example.due)} bill for ${example.unit}: ${example.bill.text}. Total KSh ${(example.bill.total / 100).toLocaleString("en-KE")}, due …`}
          </p>
          <p className="mt-2 text-xs text-ink-600">The same bill is in the tenant's rent account, with the meter readings{demo ? "" : " and photos"}. They can pay from there in one tap.</p>
          {demo && (
            <p className="mt-4 text-sm"><a className="text-plum-800 underline" href={`https://${portalLink(example.tenantId, example.version)}`} target="_blank" rel="noopener">Open {example.name.split(" ")[0]}'s rent account as the tenant sees it</a> <span className="text-ink-600">(no sign-in needed; the link in every SMS works the same way)</span></p>
          )}
        </Card>
      )}
    </div>
  );
}
