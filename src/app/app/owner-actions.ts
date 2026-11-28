"use server";

import { revalidatePath } from "next/cache";
import { appContext } from "@/lib/app/context";
import { toCents } from "@/lib/money";
import { computeStatement } from "@/lib/owners/statement";
import { statementPdf } from "@/lib/owners/pdf";
import type { ActionResult } from "@/components/app/ActionForm";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const plain = (m: string) => (/not allowed|permission|row-level/i.test(m) ? "You don’t have permission to do that." : m.length < 220 ? m : "That didn’t work. Please try again.");

export async function setCommission(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, can } = await appContext();
  if (!can.edit) return { error: "Only owners and managers set commission." };
  const pct = Number(str(f, "pct")), fixed = str(f, "fixed") ? toCents(str(f, "fixed")) : 0;
  if (!(pct >= 0 && pct <= 50)) return { error: "Commission is a percentage between 0 and 50." };
  const { error } = await supabase.from("owners").update({ commission_rate_bp: Math.round(pct * 100), commission_fixed_per_unit: fixed }).eq("id", str(f, "owner_id"));
  if (error) return { error: plain(error.message) };
  revalidatePath("/app/owners");
  return { ok: true, message: "Commission saved. It applies to statements you generate from now on." };
}

export async function addExpense(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase } = await appContext();
  let amount: number;
  try { amount = toCents(str(f, "amount")); } catch { return { error: "Enter the amount in shillings." }; }
  const { error } = await supabase.rpc("create_expense", { p_property: str(f, "property_id"), p_category: str(f, "category"), p_description: str(f, "description"), p_amount: amount, p_spent: str(f, "spent_on") || null });
  if (error) return { error: plain(error.message) };
  revalidatePath("/app", "layout");
  return { ok: true, message: "Expense recorded. Large expenses on an owner’s property wait for their approval." };
}

export async function decideExpense(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase } = await appContext();
  const { error } = await supabase.rpc("decide_expense", { p_expense: str(f, "id"), p_approve: str(f, "approve") === "1", p_note: str(f, "note") });
  if (error) return { error: plain(error.message) };
  revalidatePath("/app", "layout");
  return { ok: true, message: str(f, "approve") === "1" ? "Approved." : "Declined." };
}

export async function generateStatement(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, org, can, role } = await appContext();
  if (!can.edit && role !== "accountant") return { error: "You don’t have permission to do that." };
  const period = str(f, "period"), ownerId = str(f, "owner_id") || null;
  if (!/^\d{4}-\d{2}$/.test(period)) return { error: "Choose a month." };
  const c = await computeStatement(supabase, org.id, ownerId, period);
  const { error } = await supabase.rpc("save_owner_statement", { p_org: org.id, p_owner: ownerId, p_period: period, p: { ...c.result, rule: c.rule, lines: c.lines } });
  if (error) return { error: plain(error.message) };
  revalidatePath("/app/owners");
  return { ok: true, message: `Statement ready: KSh ${(c.result.remit / 100).toLocaleString("en-KE")} to remit.` };
}

export async function emailStatement(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, can, role } = await appContext();
  if (!can.edit && role !== "accountant") return { error: "You don’t have permission to do that." };
  const s = await statementPdf(supabase, str(f, "statement_id"));
  if (!s) return { error: "Statement not found." };
  if (!s.email) return { error: "Add the owner’s email on the Team page first." };
  const key = process.env.RESEND_API_KEY;
  if (!key) return { error: "Email isn’t configured." };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: "Rentife <no-reply@rentife.co.ke>", to: s.email,
      subject: `Your statement for ${s.data.period}: KSh ${(s.data.remit / 100).toLocaleString("en-KE")} from ${s.data.org}`,
      html: `<div style="font-family:Helvetica,Arial,sans-serif;max-width:520px;margin:auto;color:#1a1219"><div style="background:#4a2052;padding:20px 28px;border-radius:20px 20px 0 0"><img src="https://rentife.co.ke/brand/rentife-wordmark-white.png" alt="Rentife" width="120"></div><div style="background:#fff;padding:28px;border:1px solid #e6dde0;border-top:0;border-radius:0 0 20px 20px"><p style="font-size:16px">Dear ${s.ownerName ?? "owner"},</p><p style="font-size:16px;line-height:1.6;color:#4a3f48">Your statement from ${s.data.org} for ${s.data.period} is attached. Collected KSh ${(s.data.gross / 100).toLocaleString("en-KE")}; net to you KSh ${(s.data.remit / 100).toLocaleString("en-KE")}.</p></div></div>`,
      attachments: [{ filename: `statement-${s.data.period}.pdf`, content: Buffer.from(s.pdf).toString("base64") }] }),
  });
  if (!res.ok) return { error: "The email didn’t send. Please try again." };
  await supabase.rpc("mark_statement_emailed", { p_statement: str(f, "statement_id") });
  revalidatePath("/app/owners");
  return { ok: true, message: `Sent to ${s.email}.` };
}

export async function markRemitted(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase } = await appContext();
  const { error } = await supabase.rpc("mark_remitted", { p_statement: str(f, "statement_id"), p_ref: str(f, "ref") });
  if (error) return { error: plain(error.message) };
  revalidatePath("/app", "layout");
  return { ok: true, message: "Marked as paid to the owner." };
}

export async function markTaxFiled(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, org } = await appContext();
  const { error } = await supabase.rpc("mark_tax_filed", { p_org: org.id, p_owner: str(f, "owner_id") || null, p_period: str(f, "period"),
    p_gross: Number(str(f, "gross")), p_tax: Number(str(f, "tax")), p_ref: str(f, "ref") });
  if (error) return { error: plain(error.message) };
  revalidatePath("/app/tax");
  return { ok: true, message: "Marked as filed." };
}
