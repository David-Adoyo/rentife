import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { appContext } from "@/lib/app/context";
import { Card, PageHeader } from "@/components/app/ui";
import { ksh } from "@/lib/money";
import { reports } from "@/lib/reports";
import { PrintButton } from "@/components/app/PrintButton";

export const metadata: Metadata = { title: "Reports" };

export default async function Reports() {
  const { supabase, org, can } = await appContext();
  if (!can.seeMoney) redirect("/app");
  const list = await reports(supabase, org.id);
  return (
    <div className="space-y-8 print:space-y-4">
      <PageHeader eyebrow={org.name} title="Reports"><PrintButton /></PageHeader>
      {list.map((r) => (
        <Card key={r.key} className="min-w-0 break-inside-avoid print:shadow-none">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-medium">{r.title}</h2>
            <a href={`/app/reports/csv?report=${r.key}`} className="text-sm font-medium text-plum-800 underline print:hidden">CSV</a>
          </div>
          <p className="text-sm text-ink-600">{r.note}</p>
          <div className="relative mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-600">{r.columns.map((c, i) => <th key={c} className={`py-2 pr-3 font-semibold ${i ? "text-right" : ""}`}>{c}</th>)}</tr></thead>
              <tbody>
                {r.rows.map((row, k) => <tr key={k} className="border-b border-line/70">{row.map((v, i) => <td key={i} className={`py-2 pr-3 ${i ? "num whitespace-nowrap text-right" : ""}`}>{r.money?.includes(i) && typeof v === "number" ? ksh(v) : v}</td>)}</tr>)}
                {!r.rows.length && <tr><td className="py-3 text-ink-600" colSpan={r.columns.length}>No data yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
      ))}
    </div>
  );
}
