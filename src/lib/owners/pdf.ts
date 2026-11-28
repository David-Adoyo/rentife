import "server-only";
import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import type { SupabaseClient } from "@supabase/supabase-js";
import { OwnerStatementDocument, type OwnerStatementData } from "@/lib/pdf/owner-statement";
import { siteUrl } from "@/lib/app/safe-next";
import { todayKE } from "@/core/billing";
import { dateKE } from "@/lib/money";

/** Build the PDF from a saved statement (RLS: only people allowed to see it get a row). */
export async function statementPdf(supabase: SupabaseClient, statementId: string) {
  const { data: st } = await supabase.from("owner_statements").select("*, owners(full_name, email)").eq("id", statementId).maybeSingle();
  if (!st) return null;
  const { data: org } = await supabase.from("organisations").select("name, contact_phone").eq("id", st.org_id).single();
  const owner = (st.owners as { full_name: string; email: string | null } | null);
  const rule = st.rule as { rate_bp: number; fixed_per_unit: number };
  const lines = st.lines as { byProperty: OwnerStatementData["byProperty"]; expenses: OwnerStatementData["expenseLines"] };
  const data: OwnerStatementData = {
    org: org?.name ?? "", orgPhone: org?.contact_phone ?? null, logoUrl: `${siteUrl()}/brand/rentife-wordmark-white.png`, owner: owner?.full_name ?? org?.name ?? "", period: st.period,
    generated: dateKE(todayKE()), gross: Number(st.gross), commission: Number(st.commission), expenses: Number(st.expenses), carriedIn: Number(st.carried_in),
    due: Number(st.due), remit: Number(st.remit), carryOut: Number(st.carry_out),
    rateLabel: `${(rule.rate_bp / 100).toFixed(rule.rate_bp % 100 ? 2 : 0)}%${rule.fixed_per_unit ? ` + KSh ${rule.fixed_per_unit / 100}/unit` : ""}`,
    byProperty: lines.byProperty ?? [], expenseLines: lines.expenses ?? [], remittedRef: st.remit_ref,
  };
  const pdf = await renderToBuffer(createElement(OwnerStatementDocument, data) as Parameters<typeof renderToBuffer>[0]);
  return { pdf, data, email: owner?.email ?? null, ownerName: owner?.full_name ?? null };
}
