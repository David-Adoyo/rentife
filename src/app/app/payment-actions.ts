"use server";

import { randomBytes, createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { appContext } from "@/lib/app/context";
import { siteUrl } from "@/lib/app/safe-next";
import { toCents } from "@/lib/money";
import { withPaymentsDb } from "@/lib/payments/db";
import { DarajaError, registerC2B, simulateC2B, token, type DarajaCreds } from "@/lib/payments/daraja";
import { drainQueue } from "@/lib/payments/process";
import type { ActionResult } from "@/components/app/ActionForm";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const plain = (m: string) => (/not allowed|permission|row-level/i.test(m) ? "You don’t have permission to do that." : m.length < 200 ? m : "That didn’t work. Please try again.");

/* ── M-Pesa connection (owner only; RLS + the database functions check again) ─────────────── */
export async function saveDaraja(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, org, role } = await appContext();
  if (role !== "owner") return { error: "Only the owner can connect M-Pesa." };
  const provider = str(f, "provider"), shortcode = str(f, "shortcode"), environment = str(f, "environment");
  if (!["mpesa_paybill", "mpesa_till"].includes(provider)) return { error: "Choose Paybill or Till." };
  if (!/^\d{5,7}$/.test(shortcode)) return { error: "The Paybill or Till number has 5 to 7 digits." };
  const { error } = await supabase.rpc("save_daraja", {
    p_org: org.id, p_provider: provider, p_shortcode: shortcode, p_environment: environment,
    p_key: str(f, "consumer_key"), p_secret: str(f, "consumer_secret"), p_passkey: str(f, "passkey"),
  });
  if (error) return { error: plain(error.message) };
  // Keep "how tenants pay" (notices, invoices) in step with the connected number.
  if (environment === "production") {
    await supabase.from("payment_settings").upsert({ org_id: org.id, method: provider, shortcode }, { onConflict: "org_id" });
  }
  revalidatePath("/app/payments", "layout");
  return { ok: true, message: "Saved. Your keys are stored encrypted and can’t be shown again. Next: test the connection." };
}

async function ownerCreds(): Promise<{ id: string; creds: DarajaCreds } | { error: string }> {
  const { org, role } = await appContext();
  if (role !== "owner") return { error: "Only the owner can do this." };
  const found = await withPaymentsDb(async (sql) => {
    const [i] = await sql`select id from public.payment_integrations where org_id = ${org.id}`;
    if (!i) return null;
    const [c] = await sql`select * from app.daraja_credentials(${i.id})`;
    return { i, c };
  });
  if (!found) return { error: "Save your Daraja details first." };
  const { i, c } = found;
  if (!c?.consumer_key || !c?.consumer_secret) return { error: "Save your consumer key and secret first." };
  return { id: i.id, creds: { environment: c.environment, consumer_key: c.consumer_key, consumer_secret: c.consumer_secret, shortcode: c.shortcode, provider: c.provider } };
}

export async function testConnection(_: ActionResult): Promise<ActionResult> {
  const r = await ownerCreds();
  if ("error" in r) return r;
  const status = (st: string | null, err: string | null, pending: string | null, hint: string | null, promote: boolean) =>
    withPaymentsDb((sql) => sql`select public.integration_status(${r.id}, ${st}, ${err}, ${pending}, ${hint}, ${promote})`);
  try {
    await token(r.creds);
    await status("connected", null, null, null, false);
    revalidatePath("/app/payments", "layout");
    return { ok: true, message: "Connected: Safaricom accepted your keys. Next: register your payment notifications." };
  } catch (e) {
    const msg = e instanceof DarajaError ? e.message : "Couldn’t reach Safaricom. Please try again in a minute.";
    await status("error", msg, null, null, false);
    revalidatePath("/app/payments", "layout");
    return { error: msg };
  }
}

export async function registerUrls(_: ActionResult): Promise<ActionResult> {
  const r = await ownerCreds();
  if ("error" in r) return r;
  const status = (st: string | null, err: string | null, pending: string | null, hint: string | null, promote: boolean) =>
    withPaymentsDb((sql) => sql`select public.integration_status(${r.id}, ${st}, ${err}, ${pending}, ${hint}, ${promote})`);
  const secret = randomBytes(24).toString("base64url");
  const hash = createHash("sha256").update(secret).digest("hex");
  await status(null, null, hash, null, false); // accepted from now on
  const base = `${siteUrl()}/api/hooks/c2b/${r.id}/${secret}`;
  try {
    await registerC2B(r.creds, `${base}/confirm`, `${base}/validate`);
    await status("registered", null, null, secret.slice(-4), true);
    revalidatePath("/app/payments", "layout");
    return { ok: true, message: "Done. Safaricom will now tell Rentife about every payment to this number within seconds." };
  } catch (e) {
    const msg = e instanceof DarajaError ? e.message : "Couldn’t reach Safaricom. Please try again in a minute.";
    await status("error", msg, null, null, false);
    revalidatePath("/app/payments", "layout");
    return { error: msg };
  }
}

export async function sendTestPayment(_: ActionResult, f: FormData): Promise<ActionResult> {
  const r = await ownerCreds();
  if ("error" in r) return r;
  if (r.creds.environment !== "sandbox") return { error: "Test payments only work in sandbox mode." };
  let amount: number;
  try { amount = toCents(str(f, "amount")) / 100; } catch { return { error: "Enter an amount in shillings." }; }
  if (!Number.isInteger(amount) || amount < 1) return { error: "Use a whole number of shillings." };
  try {
    await simulateC2B(r.creds, amount, str(f, "bill_ref"));
    return { ok: true, message: "Safaricom accepted the test payment. It should appear in the feed within a few seconds." };
  } catch (e) {
    return { error: e instanceof DarajaError ? e.message : "Couldn’t reach Safaricom. Please try again in a minute." };
  }
}

/* ── Review queue ─────────────────────────────────────────────────────────────────────── */
export async function assignPayment(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, can } = await appContext();
  if (!can.edit) return { error: "Only owners and managers can assign payments." };
  const paymentId = str(f, "payment_id");
  const splits: { tenancy_id: string; amount: number }[] = [];
  try {
    for (let i = 0; i < 4; i++) {
      const t = str(f, `tenancy_${i}`);
      if (!t) continue;
      splits.push({ tenancy_id: t, amount: toCents(str(f, `amount_${i}`)) });
    }
  } catch { return { error: "Enter each amount as a number." }; }
  if (!splits.length) return { error: "Choose who paid." };
  const { error } = await supabase.rpc("assign_payment", { p_payment: paymentId, p_splits: splits, p_note: str(f, "note") });
  if (error) return { error: plain(error.message) };
  revalidatePath("/app/payments", "layout");
  return { ok: true, message: splits.length > 1 ? "Split and receipted. Rentife will remember this phone." : "Assigned and receipted. Rentife will remember this phone next time." };
}

export async function notOurs(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase } = await appContext();
  const { error } = await supabase.rpc("mark_not_ours", { p_payment: str(f, "payment_id"), p_note: str(f, "note") });
  if (error) return { error: plain(error.message) };
  revalidatePath("/app/payments", "layout");
  return { ok: true, message: "Marked as not ours. Arrange the refund with the payer or Safaricom." };
}

export async function reversePayment(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, role } = await appContext();
  if (role !== "owner") return { error: "Only the owner can reverse a payment." };
  const { error } = await supabase.rpc("reverse_payment", { p_payment: str(f, "payment_id"), p_reason: str(f, "reason") });
  if (error) return { error: plain(error.message) };
  revalidatePath("/app", "layout");
  return { ok: true, message: "Reversed. The tenant’s balance and charges are back as they were, and the receipt is cancelled." };
}

/** Match anything still waiting (also runs automatically within seconds of each payment). */
export async function matchNow(_: ActionResult): Promise<ActionResult> {
  const { can } = await appContext();
  if (!can.edit) return { error: "Only owners and managers can do this." };
  await drainQueue(200); // the queue is shared, so no counts are shown (they could include other organisations)
  revalidatePath("/app/payments", "layout");
  return { ok: true, message: "Done. Anything Rentife couldn’t match for certain is in the review queue." };
}

/* ── Statement import (fallback when there is no Daraja connection) ───────────────────────── */
import type { ParsedPayment } from "@/lib/payments/statement";
export type ImportPreview = { error?: string; ok?: boolean; message?: string; format?: string; rows?: (ParsedPayment & { duplicate: boolean })[]; skipped?: { row: number; reason: string }[] };

export async function previewStatement(_: ImportPreview, f: FormData): Promise<ImportPreview> {
  const { supabase, org, can } = await appContext();
  if (!can.edit) return { error: "Only owners and managers can import payments." };
  const file = f.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Choose a statement file (CSV or Excel)." };
  if (file.size > 5_000_000) return { error: "That file is over 5 MB. Export a shorter date range." };
  const { parseStatement } = await import("@/lib/payments/statement");
  const { parseCsv } = await import("@/lib/register");
  let grid: string[][];
  if (/\.xlsx$/i.test(file.name)) {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(Buffer.from(await file.arrayBuffer()) as never);
    const ws = wb.worksheets[0];
    grid = [];
    ws.eachRow({ includeEmpty: true }, (row) => {
      const cells: string[] = [];
      row.eachCell({ includeEmpty: true }, (c, i) => {
        const v = c.value as unknown;
        cells[i - 1] = v instanceof Date ? `${v.toISOString().slice(0, 19).replace("T", " ")}` : v && typeof v === "object" && "result" in (v as object) ? String((v as { result: unknown }).result) : String(v ?? "");
      });
      grid.push(cells);
    });
  } else if (/\.csv$/i.test(file.name) || file.type.includes("csv")) {
    grid = parseCsv(await file.text());
  } else return { error: "Upload the statement as CSV or Excel (.xlsx). PDF statements aren’t supported yet." };
  const r = parseStatement(grid);
  if (!r.payments.length) return { error: r.format === "unknown" ? "We couldn’t find the columns we need (a receipt or reference number, a date and the amount paid in)." : "No incoming payments found in this file.", skipped: r.skipped };
  const refs = r.payments.map((p) => p.provider_ref);
  const { data: existing } = await supabase.from("payments").select("provider_ref").eq("org_id", org.id).in("provider_ref", refs);
  const have = new Set((existing ?? []).map((e) => e.provider_ref));
  return { ok: true, format: r.format, rows: r.payments.map((p) => ({ ...p, duplicate: have.has(p.provider_ref) })), skipped: r.skipped };
}

export async function importStatement(_: ImportPreview, f: FormData): Promise<ImportPreview> {
  const { supabase, org, can } = await appContext();
  if (!can.edit) return { error: "Only owners and managers can import payments." };
  const { msisdnFromMpesa } = await import("@/lib/payments/phone");
  let rows: ParsedPayment[];
  try { rows = JSON.parse(str(f, "rows")); } catch { return { error: "Please upload the file again." }; }
  if (!Array.isArray(rows) || rows.length > 2000) return { error: "Please upload the file again." };
  let added = 0, dupes = 0;
  for (const p of rows) {
    if (!/^[A-Z0-9-]{4,40}$/.test(String(p.provider_ref)) || !(Number(p.amount) > 0) || !/^\d{4}-\d{2}-\d{2}T/.test(String(p.paid_at))) continue;
    const { data, error } = await supabase.rpc("ingest_payment", {
      p_org: org.id, p_integration: null, p_raw: null,
      p: { provider_ref: p.provider_ref, amount: Math.round(Number(p.amount)), ...msisdnFromMpesa(p.msisdn), payer_name: String(p.payer_name ?? ""), bill_ref: String(p.bill_ref ?? ""), paid_at: p.paid_at, channel: "import" },
    });
    if (error) return { error: plain(error.message) };
    data ? added++ : dupes++;
  }
  await drainQueue(added + 10);
  revalidatePath("/app", "layout");
  return { ok: true, message: `Imported ${added} payment${added === 1 ? "" : "s"}${dupes ? `; ${dupes} already in Rentife were skipped` : ""}. Matched ones are receipted; the rest are in the review queue.` };
}

/** "Request payment": an M-Pesa prompt on the tenant's phone (owner/manager). */
export async function requestPayment(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, org, can } = await appContext();
  if (!can.edit) return { error: "Only owners and managers can request payments." };
  const { data: t } = await supabase.from("tenancies").select("id, units(unit_code), tenants(phones)").eq("id", str(f, "tenancy_id")).eq("org_id", org.id).maybeSingle();
  if (!t) return { error: "Tenancy not found." };
  let cents: number;
  try { cents = toCents(str(f, "amount")); } catch { return { error: "Enter the amount in shillings." }; }
  const { requestStk } = await import("@/lib/payments/stk");
  const r = await requestStk({ orgId: org.id, tenancyId: t.id, unitCode: (t.units as unknown as { unit_code: string }).unit_code,
    phone: str(f, "phone") || ((t.tenants as unknown as { phones: string[] }).phones?.[0] ?? ""), amountCents: cents, by: "landlord" });
  return r.ok ? { ok: true, message: r.message.replace("Check your phone", "Prompt sent to the tenant’s phone") } : { error: r.message };
}
