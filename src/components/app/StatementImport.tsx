"use client";

import { useActionState } from "react";
import { CheckCircle } from "@phosphor-icons/react";
import type { ImportPreview } from "@/app/app/payment-actions";

const ksh = (c: number) => `KSh ${(c / 100).toLocaleString("en-KE", { maximumFractionDigits: 0 })}`;

export function StatementImport({ preview, commit }: {
  preview: (s: ImportPreview, f: FormData) => Promise<ImportPreview>; commit: (s: ImportPreview, f: FormData) => Promise<ImportPreview>;
}) {
  const [p, previewAction, previewing] = useActionState(preview, {});
  const [c, commitAction, committing] = useActionState(commit, {});
  const fresh = (p.rows ?? []).filter((r) => !r.duplicate);
  if (c.ok) return <p role="status" className="flex items-start gap-2 rounded-xl bg-paid/10 px-4 py-3 text-paid"><CheckCircle size={20} weight="fill" className="mt-0.5 shrink-0" /> {c.message} <a href="/app/payments" className="ml-1 font-medium underline">See payments</a></p>;
  return (
    <div className="space-y-5">
      <form action={previewAction} className="flex flex-wrap items-end gap-3">
        <label className="text-sm font-medium">Statement file (CSV or Excel)
          <input name="file" type="file" accept=".csv,.xlsx" required className="mt-1.5 block text-sm file:mr-3 file:rounded-full file:border-0 file:bg-plum-800 file:px-4 file:py-2 file:text-white" />
        </label>
        <button disabled={previewing} className="btn btn-outline h-11">{previewing ? "Reading…" : "Preview"}</button>
      </form>
      {p.error && <p role="alert" className="rounded-xl bg-overdue/10 px-4 py-3 text-sm text-overdue">{p.error}</p>}
      {p.rows && (
        <div>
          <p aria-live="polite" className="text-sm">
            Found <b>{p.rows.length}</b> payments in ({p.format === "mpesa" ? "M-PESA statement" : "bank statement"}), total <b className="num">{ksh(p.rows.reduce((s, r) => s + r.amount, 0))}</b>.
            {p.rows.length - fresh.length > 0 && <> {p.rows.length - fresh.length} are already in Rentife and will be skipped.</>}
            {!!p.skipped?.length && <> {p.skipped.length} rows ignored.</>}
          </p>
          <div className="relative mt-3 max-h-[28rem] overflow-auto rounded-xl border border-line">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="sticky top-0 bg-cream-100 text-left text-xs uppercase tracking-wide text-ink-600">
                <tr><th className="px-3 py-2">Row</th><th>Reference</th><th>Date</th><th>Payer</th><th>Account</th><th className="px-3 text-right">Amount</th></tr>
              </thead>
              <tbody>
                {p.rows.map((r) => (
                  <tr key={r.provider_ref} className={`border-t border-line ${r.duplicate ? "text-ink-600 line-through" : ""}`}>
                    <td className="num px-3 py-1.5">{r.row}</td><td className="num">{r.provider_ref}</td><td className="num whitespace-nowrap">{r.paid_at.slice(0, 16).replace("T", " ")}</td>
                    <td>{r.payer_name}</td><td className="num">{r.bill_ref}</td><td className="num whitespace-nowrap px-3 text-right">{ksh(r.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!!p.skipped?.length && (
            <details className="mt-2 text-sm text-ink-600"><summary className="cursor-pointer">Rows ignored</summary>
              <ul className="mt-1 list-disc pl-5">{p.skipped.map((s) => <li key={s.row}>Row {s.row}: {s.reason}</li>)}</ul>
            </details>
          )}
          <form action={commitAction} className="mt-4">
            <input type="hidden" name="rows" value={JSON.stringify(fresh)} />
            {c.error && <p role="alert" className="mb-3 rounded-xl bg-overdue/10 px-4 py-3 text-sm text-overdue">{c.error}</p>}
            <button disabled={committing || !fresh.length} className="btn btn-primary h-11">{committing ? "Importing and matching…" : `Import ${fresh.length} payments`}</button>
          </form>
        </div>
      )}
    </div>
  );
}
