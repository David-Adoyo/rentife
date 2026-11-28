import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { appContext } from "@/lib/app/context";
import { ActionForm } from "@/components/app/ActionForm";
import { Card, Field, input } from "@/components/app/ui";
import { ksh } from "@/lib/money";
import { siteUrl } from "@/lib/app/safe-next";
import { withPaymentsDb } from "@/lib/payments/db";
import { reversePayment } from "../../../payment-actions";

export const metadata: Metadata = { title: "Payment" };
const when = (d: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", dateStyle: "medium", timeStyle: "medium" }).format(new Date(d));
const STATUS: Record<string, string> = { auto_matched: "Matched automatically", manual: "Assigned by a person", split: "Split between units", suggested: "Waiting for review", unmatched: "Waiting for review", pending: "Being matched", not_ours: "Not ours", reversed: "Reversed" };

export default async function PaymentPage({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, org, can, role } = await appContext();
  if (!can.seeMoney) redirect("/app");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data: p } = await supabase.from("payments").select("*").eq("id", id).eq("org_id", org.id).maybeSingle(); // RLS decides
  if (!p) notFound();
  const [{ data: entries }, { data: receipts }, { data: msgs }] = await Promise.all([
    supabase.from("ledger_entries").select("id, kind, debit, credit, tenancy_id, description, effective_date").eq("payment_id", id).order("id"),
    supabase.from("receipts").select("id, number, verify_code, amount, tenancy_id, created_at, voided_at").eq("payment_id", id),
    supabase.from("message_outbox").select("id, template, status, created_at, receipt_id").in("receipt_id", (await supabase.from("receipts").select("id").eq("payment_id", id)).data?.map((r) => r.id) ?? ["00000000-0000-0000-0000-000000000000"]),
  ]);
  const entryIds = (entries ?? []).map((e) => e.id);
  const { data: allocs } = entryIds.length ? await supabase.from("allocations").select("ledger_entry_id, amount, charges(description, due_date)").in("ledger_entry_id", entryIds) : { data: [] };
  const tenancyIds = [...new Set((entries ?? []).map((e) => e.tenancy_id))];
  const { data: ten } = tenancyIds.length ? await supabase.from("tenancies").select("id, tenant_id, tenants(full_name), units(unit_code)").in("id", tenancyIds) : { data: [] };
  const who = new Map((ten ?? []).map((t) => [t.id, { unit: (t.units as unknown as { unit_code: string }).unit_code, tenant: (t.tenants as unknown as { full_name: string }).full_name, tenantId: t.tenant_id }]));
  // Raw M-Pesa event: read with the service connection only after RLS confirmed this person may see the payment.
  let raw: Record<string, unknown> | null = null;
  if (p.raw_event_id && process.env.DATABASE_PAYMENTS_URL) {
    const [r] = await withPaymentsDb((sql) => sql`select payload, received_at from public.raw_mpesa_events where id = ${p.raw_event_id} and org_id = ${org.id}`)
      .catch((e) => { console.error("[payment] raw event", e); return []; });
    if (r) raw = { ...(r.payload as Record<string, unknown>), MSISDN: p.msisdn_last3 ? `•••••••••${p.msisdn_last3}` : "(hidden)", _received: r.received_at };
  }
  const latency = raw && receipts?.[0] ? (new Date(receipts[0].created_at).getTime() - new Date(raw._received as string).getTime()) / 1000 : null;

  return (
    <div className="space-y-8">
      <div>
        <Link href="/app/payments" className="text-sm text-ink-600 hover:text-plum-800">‹ Payments</Link>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-pink-700">{STATUS[p.match_status] ?? p.match_status}{p.match_confidence != null && ["auto_matched", "suggested"].includes(p.match_status) ? ` · ${p.match_confidence}% sure` : ""}</p>
            <h1 className="num mt-1 text-4xl font-medium tracking-tight">{ksh(p.amount)}</h1>
            <p className="mt-1 text-ink-600">{p.payer_name || "No name"} · {when(p.paid_at)}</p>
          </div>
          {["suggested", "unmatched"].includes(p.match_status) && <Link href="/app/payments" className="btn btn-primary h-11">Review it</Link>}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="min-w-0 space-y-6">
          <Card>
            <h2 className="text-lg font-medium">Where the money went</h2>
            {!entries?.length ? <p className="mt-3 text-ink-600">{p.match_status === "not_ours" ? `Not applied to any tenant. Note: ${p.note}` : "Not applied to a tenant yet."}</p> : (
              <ul className="mt-3 space-y-4">
                {(entries ?? []).map((e) => {
                  const w = who.get(e.tenancy_id);
                  const a = (allocs ?? []).filter((x) => x.ledger_entry_id === e.id);
                  const used = a.reduce((s, x) => s + x.amount, 0);
                  return (
                    <li key={e.id} className="rounded-xl border border-line p-4 text-sm">
                      <p className="flex flex-wrap justify-between gap-2 font-medium">
                        <span>{e.kind === "reversal" ? "Reversal" : "Payment"} · <Link className="underline" href={`/app/tenants/${w?.tenantId}?tenancy=${e.tenancy_id}`}>{w?.unit} · {w?.tenant}</Link></span>
                        <span className={`num ${e.kind === "reversal" ? "text-overdue" : "text-paid"}`}>{e.kind === "reversal" ? `+${ksh(e.debit)} owed again` : ksh(e.credit)}</span>
                      </p>
                      <ul className="mt-2 space-y-1 text-ink-600">
                        {a.map((x, i) => {
                          const c = x.charges as unknown as { description: string } | null;
                          return <li key={i} className="flex justify-between gap-2"><span>{x.amount < 0 ? "Reopened: " : "Paid: "}{c?.description}</span><span className="num">{ksh(Math.abs(x.amount))}</span></li>;
                        })}
                        {e.kind === "payment" && e.credit > used && <li className="flex justify-between gap-2"><span>Kept as credit for the next charge</span><span className="num">{ksh(e.credit - used)}</span></li>}
                      </ul>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card>
            <h2 className="text-lg font-medium">What M-Pesa sent</h2>
            <dl className="mt-3 grid grid-cols-[9rem_1fr] gap-y-1.5 text-sm">
              <dt className="text-ink-600">Transaction</dt><dd className="num">{p.provider_ref}</dd>
              <dt className="text-ink-600">Account typed</dt><dd className="num">{p.bill_ref || "(blank)"}</dd>
              <dt className="text-ink-600">Phone</dt><dd className="num">{p.msisdn_last3 ? `***${p.msisdn_last3}` : "hidden"}</dd>
              <dt className="text-ink-600">Channel</dt><dd>{{ c2b: "M-Pesa (Paybill/Till)", stk: "M-Pesa prompt", import: "Imported statement", ratiba: "M-PESA Ratiba", manual_cash: "Cash", bank: "Bank" }[p.channel as string]}</dd>
              <dt className="text-ink-600">Received by Rentife</dt><dd>{when(p.received_at)}</dd>
            </dl>
            {raw && (
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-medium text-plum-800">Raw notification from Safaricom</summary>
                <pre className="mt-2 overflow-x-auto rounded-xl bg-cream-100 p-3 text-xs">{JSON.stringify(raw, null, 2)}</pre>
              </details>
            )}
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          <Card>
            <h2 className="text-lg font-medium">Receipts</h2>
            {!receipts?.length ? <p className="mt-3 text-ink-600">Issued as soon as the payment is matched.</p> : (
              <ul className="mt-3 space-y-3 text-sm">
                {receipts.map((r) => {
                  const m = (msgs ?? []).find((x) => x.receipt_id === r.id);
                  return (
                    <li key={r.id} className="rounded-xl bg-cream-100 p-3">
                      <p className="flex justify-between gap-2 font-medium"><span className="num">{r.number}</span><span className="num">{ksh(r.amount)}</span></p>
                      {r.voided_at ? <p className="text-overdue">Cancelled (payment reversed)</p> : (
                        <p className="mt-1 flex flex-wrap gap-3">
                          <a className="font-medium text-plum-800 underline" href={`/app/payments/receipt/${r.id}`} target="_blank" rel="noopener">PDF</a>
                          <a className="font-medium text-plum-800 underline" href={`${siteUrl()}/r/${r.verify_code}`} target="_blank" rel="noopener">Public check page</a>
                        </p>
                      )}
                      <p className="mt-1 text-xs text-ink-600">SMS receipt: {m ? (m.status === "queued" ? "ready to send (SMS sending starts when Africa’s Talking is connected)" : m.status) : "—"}</p>
                    </li>
                  );
                })}
              </ul>
            )}
            {latency != null && <p className="mt-3 text-xs text-ink-600">Receipt issued {latency.toFixed(1)} s after Safaricom’s notification.</p>}
          </Card>

          {role === "owner" && entries?.some((e) => e.kind === "payment") && p.match_status !== "reversed" && (
            <Card>
              <h2 className="text-lg font-medium">Reverse this payment</h2>
              <p className="mt-1 text-sm text-ink-600">Only if Safaricom reversed it or it was refunded. The tenant’s charges reopen and the receipt is cancelled. Nothing is deleted.</p>
              <div className="mt-4">
                <ActionForm action={reversePayment} submit="Reverse payment" submitClass="btn btn-outline">
                  <input type="hidden" name="payment_id" value={p.id} />
                  <Field label="Reason" htmlFor="reason"><input id="reason" name="reason" required minLength={3} className={input} placeholder="e.g. Customer reversal approved by Safaricom" /></Field>
                </ActionForm>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
