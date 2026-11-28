import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { appContext } from "@/lib/app/context";
import { ActionForm } from "@/components/app/ActionForm";
import { Card, Field, PageHeader, input } from "@/components/app/ui";
import { dateKE, ksh } from "@/lib/money";
import { addMonths, label, todayKE } from "@/core/billing";
import { addExpense, decideExpense, emailStatement, generateStatement, markRemitted, setCommission } from "../../owner-actions";

export const metadata: Metadata = { title: "Owners" };

export default async function Owners({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const { supabase, org, can, role } = await appContext();
  if (!can.edit && role !== "accountant") redirect("/app");
  const sp = await searchParams;
  const period = /^\d{4}-\d{2}$/.test(sp.period ?? "") ? sp.period! : addMonths(todayKE().slice(0, 7), -1);
  const [{ data: owners }, { data: statements }, { data: expenses }, { data: props }, { data: o }] = await Promise.all([
    supabase.from("owners").select("id, full_name, email, phone, commission_rate_bp, commission_fixed_per_unit, residency").eq("org_id", org.id).is("archived_at", null).order("full_name"),
    supabase.from("owner_statements").select("id, owner_id, period, gross, commission, expenses, remit, carry_out, emailed_at, remitted_at, remit_ref, generated_at").eq("org_id", org.id).eq("period", period),
    supabase.from("expenses").select("id, property_id, category, description, amount, spent_on, status, decision_note, ticket_id, properties(name, owner_id)").eq("org_id", org.id).order("spent_on", { ascending: false }).limit(60),
    supabase.from("properties").select("id, name, owner_id").eq("org_id", org.id).is("archived_at", null).order("name"),
    supabase.from("organisations").select("owner_approval_threshold").eq("id", org.id).single(),
  ]);
  const rows = [...(owners ?? []).map((w) => ({ id: w.id as string | null, name: w.full_name, w })), ...((props ?? []).some((p) => !p.owner_id) ? [{ id: null, name: `${org.name} (own properties)`, w: null }] : [])];
  const stOf = (id: string | null) => (statements ?? []).find((s) => s.owner_id === id);
  return (
    <div className="space-y-8">
      <PageHeader eyebrow={org.name} title="Owners and statements">
        <nav aria-label="Month" className="flex gap-2 text-sm">
          <Link className="btn btn-outline h-10" href={`?period=${addMonths(period, -1)}`}>‹ {label(addMonths(period, -1))}</Link>
          <Link className="btn btn-outline h-10" href={`?period=${addMonths(period, 1)}`}>{label(addMonths(period, 1))} ›</Link>
        </nav>
      </PageHeader>
      <p className="max-w-3xl text-ink-600">Each month: rent collected for an owner’s properties, minus your commission and approved expenses, is what you remit. Rentife never moves the money; you record the reference when you pay.</p>
      <div className="space-y-4">
        {rows.map((r) => {
          const st = stOf(r.id);
          return (
            <Card key={r.id ?? "own"}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-medium">{r.name}</h2>
                  <p className="text-sm text-ink-600">{(props ?? []).filter((p) => p.owner_id === r.id).map((p) => p.name).join(", ") || "No properties"}{r.w ? ` · ${r.w.email ?? "no email"}${r.w.residency === "non_resident" ? " · non-resident" : ""}` : ""}</p>
                </div>
                {st ? (
                  <div className="text-right">
                    <p className="text-sm text-ink-600">{label(period)} · collected {ksh(st.gross)} · commission {ksh(st.commission)} · expenses {ksh(st.expenses)}</p>
                    <p className="num text-2xl font-semibold">{ksh(st.remit)} <span className="text-sm font-normal text-ink-600">{st.remitted_at ? `paid ${dateKE(st.remitted_at)} · ${st.remit_ref}` : "to remit"}</span></p>
                    {st.carry_out < 0 && <p className="text-sm text-[#8a5c0f]">{ksh(-st.carry_out)} shortfall carries to next month</p>}
                  </div>
                ) : <p className="text-sm text-ink-600">No statement for {label(period)} yet.</p>}
              </div>
              <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-line pt-4">
                {!st?.remitted_at && <ActionForm action={generateStatement} submit={st ? "Recalculate" : `Prepare ${label(period)} statement`} submitClass={st ? "btn btn-outline h-10 min-h-10" : "btn btn-primary h-10 min-h-10"}>
                  <input type="hidden" name="owner_id" value={r.id ?? ""} /><input type="hidden" name="period" value={period} /></ActionForm>}
                {st && <a href={`/app/owners/statement?id=${st.id}`} target="_blank" rel="noopener" className="btn btn-outline h-10 min-h-10">PDF</a>}
                {st && r.w?.email && <ActionForm action={emailStatement} submit={st.emailed_at ? "Email again" : "Email to owner"} submitClass="btn btn-outline h-10 min-h-10"><input type="hidden" name="statement_id" value={st.id} /></ActionForm>}
                {st && !st.remitted_at && can.edit && (
                  <ActionForm action={markRemitted} submit="Mark as paid" submitClass="btn btn-outline h-10 min-h-10" className="flex items-end gap-2">
                    <input type="hidden" name="statement_id" value={st.id} />
                    <input name="ref" aria-label="Payment reference" placeholder="M-Pesa / bank ref" required className={`${input} mt-0 h-10 w-44`} />
                  </ActionForm>
                )}
                {r.w && can.edit && (
                  <details className="ml-auto">
                    <summary className="cursor-pointer text-sm font-medium text-plum-800">Commission: {(r.w.commission_rate_bp / 100)}%{r.w.commission_fixed_per_unit ? ` + ${ksh(r.w.commission_fixed_per_unit)}/unit` : ""}</summary>
                    <ActionForm action={setCommission} submit="Save" className="mt-2 flex items-end gap-2">
                      <input type="hidden" name="owner_id" value={r.w.id} />
                      <Field label="%" htmlFor={`c-${r.w.id}`}><input id={`c-${r.w.id}`} name="pct" inputMode="decimal" defaultValue={String(r.w.commission_rate_bp / 100)} className={`${input} w-20`} /></Field>
                      <Field label="KSh per unit" htmlFor={`f-${r.w.id}`}><input id={`f-${r.w.id}`} name="fixed" inputMode="numeric" defaultValue={String(r.w.commission_fixed_per_unit / 100)} className={`${input} w-24`} /></Field>
                    </ActionForm>
                  </details>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card className="min-w-0">
          <h2 className="text-lg font-medium">Expenses</h2>
          <p className="mt-1 text-sm text-ink-600">Repair costs are added automatically. On an owner’s property, anything over {ksh(o?.owner_approval_threshold ?? 0)} waits for the owner’s approval.</p>
          <ul className="mt-3 divide-y divide-line text-sm">
            {(expenses ?? []).map((e) => {
              const p = e.properties as unknown as { name: string; owner_id: string | null };
              return (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span className="min-w-0"><span className="block font-medium">{e.description}</span><span className="text-ink-600">{p.name} · {dateKE(e.spent_on)} · {e.category}{e.decision_note ? ` · “${e.decision_note}”` : ""}</span></span>
                  <span className="flex items-center gap-2">
                    <span className="num">{ksh(e.amount)}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${e.status === "approved" ? "bg-paid/10 text-paid" : e.status === "pending" ? "bg-partial/15 text-[#8a5c0f]" : "bg-overdue/10 text-overdue"}`}>{e.status === "pending" ? "Awaiting owner" : e.status}</span>
                    {e.status === "pending" && role === "owner" && <ActionForm action={decideExpense} submit="Approve" submitClass="btn btn-outline h-8 min-h-8"><input type="hidden" name="id" value={e.id} /><input type="hidden" name="approve" value="1" /></ActionForm>}
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
        {can.edit && (
          <Card className="h-fit">
            <h2 className="text-lg font-medium">Record an expense</h2>
            <ActionForm action={addExpense} submit="Add expense" className="mt-4 space-y-3">
              <Field label="Property" htmlFor="ep"><select id="ep" name="property_id" className={input}>{(props ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Category" htmlFor="ec"><select id="ec" name="category" className={input}>{["repairs", "utilities", "cleaning", "security", "management", "insurance", "other"].map((c) => <option key={c}>{c}</option>)}</select></Field>
                <Field label="Amount (KSh)" htmlFor="ea"><input id="ea" name="amount" inputMode="numeric" required className={input} /></Field>
              </div>
              <Field label="What for" htmlFor="ed"><input id="ed" name="description" required className={input} /></Field>
              <Field label="Date" htmlFor="es"><input id="es" name="spent_on" type="date" defaultValue={todayKE()} className={input} /></Field>
            </ActionForm>
          </Card>
        )}
      </div>
    </div>
  );
}
