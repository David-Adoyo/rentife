import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ownerStatement } from "@/core/statements";
import { addMonths } from "@/core/billing";

/**
 * Inputs for one owner's monthly statement, read with the viewer's own permissions (RLS), then computed by the tested
 * engine in src/core/statements.ts. ownerId null = the organisation's own (un-owned) properties.
 */
export async function computeStatement(supabase: SupabaseClient, orgId: string, ownerId: string | null, period: string) {
  const [{ data: props }, { data: owner }] = await Promise.all([
    ownerId ? supabase.from("properties").select("id, name").eq("org_id", orgId).eq("owner_id", ownerId) : supabase.from("properties").select("id, name").eq("org_id", orgId).is("owner_id", null),
    ownerId ? supabase.from("owners").select("id, full_name, email, phone, commission_rate_bp, commission_fixed_per_unit").eq("id", ownerId).single() : Promise.resolve({ data: null }),
  ]);
  const ids = (props ?? []).map((p) => p.id);
  const none = ["00000000-0000-0000-0000-000000000000"];
  const [{ data: cash }, { data: exps }, { data: units }, { data: prev }] = await Promise.all([
    supabase.from("cash_received").select("property_id, tenancy_id, effective_date, received, reversed").eq("org_id", orgId).eq("period", period).in("property_id", ids.length ? ids : none),
    supabase.from("expenses").select("id, property_id, category, description, amount, spent_on, status").eq("org_id", orgId).in("property_id", ids.length ? ids : none)
      .gte("spent_on", `${period}-01`).lt("spent_on", `${addMonths(period, 1)}-01`),
    supabase.from("unit_board").select("id, property_id, status").eq("org_id", orgId).in("property_id", ids.length ? ids : none),
    supabase.from("owner_statements").select("carry_out").eq("org_id", orgId).eq("period", addMonths(period, -1)).filter("owner_id", ownerId ? "eq" : "is", ownerId ?? null).maybeSingle(),
  ]);
  const rule = { rate_bp: owner?.commission_rate_bp ?? 0, fixed_per_unit: Number(owner?.commission_fixed_per_unit ?? 0) };
  const occupied = (units ?? []).filter((u) => u.status === "occupied" || u.status === "notice").length;
  const r = ownerStatement({
    received: (cash ?? []).map((c) => Number(c.received)).filter((x) => x > 0), reversed: (cash ?? []).map((c) => Number(c.reversed)).filter((x) => x > 0),
    expenses: (exps ?? []).map((e) => ({ amount: Number(e.amount), approved: e.status === "approved" })), occupiedUnits: occupied, rule, carriedIn: Number(prev?.carry_out ?? 0),
  });
  const byProperty = (props ?? []).map((p) => ({ name: p.name,
    received: (cash ?? []).filter((c) => c.property_id === p.id).reduce((s, c) => s + Number(c.received) - Number(c.reversed), 0),
    units: (units ?? []).filter((u) => u.property_id === p.id).length, occupied: (units ?? []).filter((u) => u.property_id === p.id && u.status !== "vacant").length }));
  return { owner, props: props ?? [], rule, occupied, result: r, lines: { byProperty, expenses: (exps ?? []).map((e) => ({ description: e.description, category: e.category, amount: Number(e.amount), status: e.status, spent_on: e.spent_on })) } };
}
