import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { appContext } from "@/lib/app/context";
import { ActionForm } from "@/components/app/ActionForm";
import { AutoRefresh, MatchQueue, type QueueItem } from "@/components/app/MatchQueue";
import { Card, Empty, PageHeader } from "@/components/app/ui";
import { ksh } from "@/lib/money";
import { todayKE } from "@/core/billing";
import { assignPayment, matchNow, notOurs } from "../../payment-actions";

export const metadata: Metadata = { title: "Payments" };

const FILTERS = [
  { key: "all", label: "All" },
  { key: "auto_matched", label: "Matched automatically" },
  { key: "manual", label: "Assigned by you" },
  { key: "waiting", label: "Waiting" },
  { key: "not_ours", label: "Not ours" },
  { key: "reversed", label: "Reversed" },
] as const;
const STATUS: Record<string, [string, string]> = {
  auto_matched: ["Matched", "bg-paid/10 text-paid"],
  manual: ["Assigned", "bg-paid/10 text-paid"],
  split: ["Split", "bg-paid/10 text-paid"],
  suggested: ["Needs you", "bg-partial/15 text-[#8a5c0f]"],
  unmatched: ["Needs you", "bg-partial/15 text-[#8a5c0f]"],
  pending: ["Matching…", "bg-cream-100 text-ink-600"],
  not_ours: ["Not ours", "bg-vacant/15 text-[#5f5d55]"],
  reversed: ["Reversed", "bg-overdue/10 text-overdue"],
};
const when = (d: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(d));

export default async function Payments({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { supabase, org, can } = await appContext();
  if (!can.seeMoney) redirect("/app");
  const status = (await searchParams).status ?? "all";
  const monthStart = `${todayKE().slice(0, 7)}-01T00:00:00+03:00`;

  let feed = supabase.from("payments").select("id, provider_ref, amount, payer_name, msisdn_last3, bill_ref, paid_at, channel, match_status, match_confidence, matched_tenancy_id")
    .eq("org_id", org.id).order("paid_at", { ascending: false }).limit(100);
  if (status === "manual") feed = feed.in("match_status", ["manual", "split"]);
  else if (status === "waiting") feed = feed.in("match_status", ["pending", "suggested", "unmatched"]);
  else if (status !== "all") feed = feed.eq("match_status", status);

  const [{ data: payments }, { data: month }, { data: queue }, { data: tenancies }, { data: integ }] = await Promise.all([
    feed,
    supabase.from("payments").select("amount, match_status").eq("org_id", org.id).gte("paid_at", monthStart),
    supabase.from("unmatched_queue").select("payment_id, suggestions, payments(id, amount, payer_name, msisdn_last3, bill_ref, paid_at, provider_ref, channel)")
      .eq("org_id", org.id).is("resolved_at", null).order("created_at").limit(50),
    supabase.from("tenancies").select("id, status, tenants(full_name), units(unit_code)").eq("org_id", org.id),
    supabase.from("payment_integrations").select("status, environment, shortcode").eq("org_id", org.id).maybeSingle(),
  ]);
  const ten = new Map((tenancies ?? []).map((t) => [t.id, {
    unit: (t.units as unknown as { unit_code: string } | null)?.unit_code ?? "", tenant: (t.tenants as unknown as { full_name: string } | null)?.full_name ?? "", status: t.status,
  }]));
  const ids = (payments ?? []).map((p) => p.id);
  const { data: receipts } = ids.length ? await supabase.from("receipts").select("payment_id, tenancy_id").in("payment_id", ids) : { data: [] };
  const unitsFor = new Map<string, string[]>();
  for (const r of receipts ?? []) unitsFor.set(r.payment_id, [...(unitsFor.get(r.payment_id) ?? []), ten.get(r.tenancy_id)?.unit ?? ""]);

  const counted = (month ?? []).filter((p) => !["not_ours", "reversed"].includes(p.match_status));
  const received = counted.reduce((s, p) => s + p.amount, 0);
  const decided = counted.filter((p) => p.match_status !== "pending");
  const autoRate = decided.length ? Math.round((100 * decided.filter((p) => p.match_status === "auto_matched").length) / decided.length) : null;
  const items: QueueItem[] = (queue ?? []).filter((q) => q.payments).map((q) => {
    const p = q.payments as unknown as Omit<QueueItem, "suggestions">;
    const sugg = (q.suggestions as { tenancy_id: string; unit_code: string; score: number; reasons: string[] }[]).map((s) => ({ ...s, tenant: ten.get(s.tenancy_id)?.tenant ?? "" }));
    return { ...p, suggestions: sugg };
  });
  const options = [...ten.entries()].filter(([, v]) => v.status !== "ended").map(([id, v]) => ({ id, label: `${v.unit} · ${v.tenant}` })).sort((a, b) => a.label.localeCompare(b.label));

  return (
    <div className="space-y-8">
      <AutoRefresh seconds={15} />
      <PageHeader eyebrow={org.name} title="Payments">
        <div className="flex flex-wrap gap-2">
          {can.edit && <Link href="/app/payments/import" className="btn btn-outline h-11">Import statement</Link>}
          <Link href="/app/payments/connect" className="btn btn-outline h-11">M-Pesa connection</Link>
          <a href="/app/payments/export" className="btn btn-outline h-11">Export CSV</a>
        </div>
      </PageHeader>

      {!integ && (
        <div className="rounded-[1.5rem] bg-plum-900 p-6 text-white">
          <p className="text-lg font-medium">Connect your Paybill or Till so payments appear here by themselves</p>
          <p className="mt-1 max-w-2xl text-white/75">Takes about 10 minutes with your Safaricom Daraja keys. No Daraja access yet? Import your M-PESA statement instead.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/app/payments/connect" className="btn bg-white text-plum-900 h-11">Connect M-Pesa</Link>
            {can.edit && <Link href="/app/payments/import" className="btn h-11 border border-white/40 text-white">Import a statement</Link>}
          </div>
        </div>
      )}

      <section aria-label="This month" className="grid gap-4 sm:grid-cols-3">
        <Card><p className="text-sm text-ink-600">Received this month</p><p className="num mt-1 text-2xl font-semibold">{ksh(received)}</p><p className="text-sm text-ink-600">{counted.length} payments</p></Card>
        <Card><p className="text-sm text-ink-600">Matched automatically</p><p className="num mt-1 text-2xl font-semibold">{autoRate == null ? "—" : `${autoRate}%`}</p><p className="text-sm text-ink-600">this month</p></Card>
        <Card><p className="text-sm text-ink-600">Waiting for you</p><p className={`num mt-1 text-2xl font-semibold ${items.length ? "text-[#8a5c0f]" : "text-paid"}`}>{items.length}</p>
          {can.edit && <ActionForm action={matchNow} submit="Check again" className="mt-1" submitClass="text-sm font-medium text-plum-800 underline">{null}</ActionForm>}</Card>
      </section>

      <MatchQueue items={items} tenancies={options} canEdit={can.edit} assign={assignPayment} notOurs={notOurs} />

      <section aria-label="Payment feed" className="rounded-[1.5rem] bg-white p-5 shadow-soft sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-medium">Live feed</h2>
          <nav aria-label="Filter payments" className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <Link key={f.key} href={f.key === "all" ? "?" : `?status=${f.key}`} aria-current={status === f.key ? "page" : undefined}
                className={`rounded-full px-3 py-1 text-sm ${status === f.key ? "bg-plum-800 text-white" : "bg-cream-100 hover:bg-plum-100"}`}>{f.label}</Link>
            ))}
          </nav>
        </div>
        {!payments?.length ? (
          <div className="mt-4"><Empty title={status === "all" ? "No payments yet" : "None here"} text={status === "all" ? "Payments appear here within seconds of a tenant paying, once M-Pesa is connected." : "Try another filter."} /></div>
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {payments.map((p) => {
              const [label, cls] = STATUS[p.match_status] ?? [p.match_status, "bg-cream-100"];
              const units = unitsFor.get(p.id) ?? (p.matched_tenancy_id ? [ten.get(p.matched_tenancy_id)?.unit ?? ""] : []);
              return (
                <li key={p.id}>
                  <Link href={`/app/payments/${p.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 hover:bg-cream-100/60 sm:flex-nowrap">
                    <span className="num w-28 shrink-0 text-sm text-ink-600">{when(p.paid_at)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{p.payer_name || "No name"} <span className="num text-sm font-normal text-ink-600">{p.msisdn_last3 ? `***${p.msisdn_last3}` : ""}</span></span>
                      <span className="block truncate text-sm text-ink-600">Account “{p.bill_ref || "blank"}” · <span className="num">{p.provider_ref}</span>{p.channel === "import" ? " · from statement" : ""}</span>
                    </span>
                    <span className="num w-20 shrink-0 font-semibold">{units.join(" + ")}</span>
                    <span className="num w-28 shrink-0 text-right font-semibold">{ksh(p.amount)}</span>
                    <span className={`w-24 shrink-0 rounded-full px-2.5 py-0.5 text-center text-xs font-semibold ${cls}`}>{label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
