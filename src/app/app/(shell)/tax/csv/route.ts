import { cookies } from "next/headers";
import { supabaseServer } from "@/lib/supabase/server";
import { ORG_COOKIE } from "@/lib/app/context";
import { taxCentre } from "@/lib/tax";
import { TAX_DISCLAIMER } from "@/core/tax";

export const dynamic = "force-dynamic";
const cell = (v: unknown) => { const s = String(v ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

export async function GET() {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return new Response("Sign in first", { status: 401 });
  const { data: ms } = await supabase.from("memberships").select("org_id, role").eq("user_id", auth.user.id);
  const chosen = (await cookies()).get(ORG_COOKIE)?.value;
  const m = ms?.find((x) => x.org_id === chosen) ?? ms?.[0];
  if (!m || !["owner", "accountant", "passive_owner"].includes(m.role)) return new Response("Not allowed", { status: 403 });
  const t = await taxCentre(supabase, m.org_id);
  if (!t) return new Response("No tax configuration", { status: 500 });
  const rows = [["Owner", "Month", "Residential rent received (KSh)", "Tax figure (KSh)", "Due", "Commercial rent (KSh, separate)", "Filed reference"].join(",")];
  for (const p of t.people) for (const x of p.months) rows.push([p.name, x.period, (x.gross / 100).toFixed(2), (x.tax / 100).toFixed(2), x.due_date, (x.commercial / 100).toFixed(2), x.filed?.reference ?? ""].map(cell).join(","));
  rows.push("", cell(TAX_DISCLAIMER));
  return new Response(rows.join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="rentife-rental-income-tax.csv"`, "Cache-Control": "no-store" } });
}
