import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { appContext } from "@/lib/app/context";
import { ActionForm } from "@/components/app/ActionForm";
import { Card, PageHeader, input } from "@/components/app/ui";
import { dateKE, ksh } from "@/lib/money";
import { label, todayKE } from "@/core/billing";
import { decideExpense } from "../../owner-actions";

export const metadata: Metadata = { title: "My properties" };

function Ring({ pct }: { pct: number }) {
  const r = 52, c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 120 120" className="h-36 w-36" role="img" aria-label={`${pct}% of this month’s rent collected`}>
      <circle cx="60" cy="60" r={r} fill="none" stroke="currentColor" className="text-cream-100" strokeWidth="12" />
      <circle cx="60" cy="60" r={r} fill="none" stroke="currentColor" className="text-paid" strokeWidth="12" strokeLinecap="round"
        strokeDasharray={`${(c * Math.min(100, pct)) / 100} ${c}`} transform="rotate(-90 60 60)" />
      <text x="60" y="66" textAnchor="middle" className="fill-current text-[22px] font-semibold">{pct}%</text>
    </svg>
  );
}

/** Owner (diaspora) portal (masterplan §10.3): read-only, plus approving expenses. Display stays in KES. */
export default async function OwnerPortal() {
  const { supabase, org, role, membership } = await appContext();
  if (role !== "passive_owner") redirect("/app");
  const period = todayKE().slice(0, 7);
  const ownerId = (membership as { owner_id?: string }).owner_id ?? null;
  const [{ data: props }, { data: cash }, { data: charges }, { data: balances }, { data: expenses }, { data: statements }, { data: tickets }, { data: pays }] = await Promise.all([
    supabase.from("properties").select("id, name").eq("org_id", org.id),
    supabase.from("cash_received").select("received, reversed").eq("org_id", org.id).eq("period", period),
    supabase.from("charge_balances").select("amount").eq("org_id", org.id).eq("charge_type", "rent").eq("period", period),
    supabase.from("tenancy_balances").select("tenancy_id, balance").eq("org_id", org.id).gt("balance", 0),
    supabase.from("expenses").select("id, description, amount, spent_on, status, properties(name)").eq("org_id", org.id).order("spent_on", { ascending: false }).limit(20),
    supabase.from("owner_statements").select("id, period, gross, remit, remitted_at, remit_ref").eq("org_id", org.id).order("period", { ascending: false }).limit(12),
    supabase.from("tickets").select("number, title, status, created_at").eq("org_id", org.id).neq("status", "done").order("created_at", { ascending: false }).limit(10),
    supabase.from("payments").select("id, amount, paid_at, match_status, provider_ref").eq("org_id", org.id).in("match_status", ["auto_matched", "manual", "split"]).order("paid_at", { ascending: false }).limit(10),
  ]);
  const collected = (cash ?? []).reduce((s, c) => s + Number(c.received) - Number(c.reversed), 0);
  const expected = (charges ?? []).reduce((s, c) => s + Number(c.amount), 0);
  const pct = expected ? Math.round((100 * collected) / expected) : 0;
  const arrears = (balances ?? []).reduce((s, b) => s + Number(b.balance), 0);
  return (
    <div className="space-y-8">
      <PageHeader eyebrow={org.name} title="My properties" />
      <p className="text-ink-600">{(props ?? []).map((p) => p.name).join(" · ") || "No properties yet"}{ownerId ? "" : ""}. Amounts in Kenyan shillings.</p>
      <section className="grid gap-4 sm:grid-cols-3">
        <Card className="flex items-center gap-4"><Ring pct={pct} /><div><p className="text-sm text-ink-600">Collected in {label(period)}</p><p className="num text-xl font-semibold">{ksh(collected)}</p><p className="text-sm text-ink-600">of {ksh(expected)} rent due</p></div></Card>
        <Card><p className="text-sm text-ink-600">Owed by tenants now</p><p className="num mt-1 text-3xl font-semibold text-overdue">{ksh(arrears)}</p><p className="text-sm text-ink-600">{balances?.length ?? 0} tenants</p></Card>
        <Card><p className="text-sm text-ink-600">Repairs open</p><p className="num mt-1 text-3xl font-semibold">{tickets?.length ?? 0}</p>
          <ul className="mt-1 text-sm text-ink-600">{(tickets ?? []).slice(0, 3).map((k) => <li key={k.number}>#{k.number} {k.title} · {k.status.replace("_", " ")}</li>)}</ul></Card>
      </section>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-lg font-medium">Expenses needing your approval</h2>
          <ul className="mt-3 space-y-3 text-sm">
            {(expenses ?? []).filter((e) => e.status === "pending").map((e) => (
              <li key={e.id} className="rounded-xl bg-cream-100 p-3">
                <p className="flex justify-between gap-2 font-medium"><span>{e.description}</span><span className="num">{ksh(e.amount)}</span></p>
                <p className="text-ink-600">{(e.properties as unknown as { name: string }).name} · {dateKE(e.spent_on)}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <ActionForm action={decideExpense} submit="Approve" submitClass="btn btn-primary h-9 min-h-9"><input type="hidden" name="id" value={e.id} /><input type="hidden" name="approve" value="1" /></ActionForm>
                  <ActionForm action={decideExpense} submit="Decline" submitClass="btn btn-outline h-9 min-h-9" className="flex items-end gap-2">
                    <input type="hidden" name="id" value={e.id} /><input type="hidden" name="approve" value="0" />
                    <input name="note" required minLength={3} aria-label="Reason for declining" placeholder="Why?" className={`${input} mt-0 h-9 w-40`} />
                  </ActionForm>
                </div>
              </li>
            ))}
            {!(expenses ?? []).some((e) => e.status === "pending") && <li className="text-ink-600">Nothing waiting.</li>}
          </ul>
          <h3 className="mt-5 text-sm font-semibold">Recent expenses</h3>
          <ul className="mt-1 text-sm text-ink-600">{(expenses ?? []).filter((e) => e.status !== "pending").slice(0, 6).map((e) => <li key={e.id}>{dateKE(e.spent_on)} · {e.description} · {ksh(e.amount)} · {e.status}</li>)}</ul>
        </Card>
        <Card>
          <h2 className="text-lg font-medium">Statements</h2>
          <ul className="mt-3 divide-y divide-line text-sm">
            {(statements ?? []).map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 py-2.5">
                <span>{label(s.period)} · collected {ksh(s.gross)}<br /><span className="text-ink-600">{s.remitted_at ? `Paid ${dateKE(s.remitted_at)} · ${s.remit_ref}` : "Not yet paid"}</span></span>
                <span className="flex items-center gap-3"><span className="num font-semibold">{ksh(s.remit)}</span><a className="font-medium text-plum-800 underline" href={`/app/owners/statement?id=${s.id}`} target="_blank" rel="noopener">PDF</a></span>
              </li>
            ))}
            {!statements?.length && <li className="py-2 text-ink-600">Your first statement appears after the month closes.</li>}
          </ul>
          <h3 className="mt-5 text-sm font-semibold">Latest payments from tenants</h3>
          <ul className="mt-1 text-sm text-ink-600">{(pays ?? []).map((p) => <li key={p.id} className="num">{dateKE(p.paid_at)} · {ksh(p.amount)} · {p.provider_ref}</li>)}</ul>
        </Card>
      </div>
    </div>
  );
}
