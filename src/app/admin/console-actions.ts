"use server";

import { revalidatePath } from "next/cache";
import { adminDb, audit } from "@/lib/admin/db";
import { requireAdmin } from "@/lib/admin/session";

export type ConsoleState = { error?: string; ok?: string } | undefined;
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const uuid = (v: string) => /^[0-9a-f-]{36}$/.test(v);

/** Staff actions on an organisation's subscription. Every action is written to the admin audit log. */
export async function subscriptionAction(_: ConsoleState, f: FormData): Promise<ConsoleState> {
  const admin = await requireAdmin();
  const sql = adminDb();
  const org = str(f, "org_id"), what = str(f, "what");
  if (!uuid(org)) return { error: "Bad organisation" };
  if (what === "extend_trial") {
    const days = Math.min(90, Math.max(1, Number(str(f, "days")) || 14));
    await sql`update public.subscriptions set status = 'trial', trial_ends_on = greatest(coalesce(trial_ends_on, current_date), current_date) + ${days}::int, updated_at = now() where org_id = ${org}`;
    await audit(admin.id, "subscription_trial_extended", "organisation", org, { days });
  } else if (what === "invoice_paid") {
    const inv = str(f, "invoice_id"), ref = str(f, "reference");
    if (!uuid(inv) || ref.length < 3) return { error: "Choose the invoice and enter the payment reference." };
    await sql`select public.rentife_invoice_paid(${inv}, 'manual', ${ref})`;
    await audit(admin.id, "rentife_invoice_paid_manually", "rentife_invoice", inv, { reference: ref });
  } else if (what === "restore" || what === "read_only") {
    await sql`select public.subscription_apply(${org}, ${what === "restore" ? "active" : "read_only"}, null)`;
    await audit(admin.id, `subscription_${what}`, "organisation", org);
  } else return { error: "Unknown action" };
  revalidatePath(`/admin/orgs/${org}`);
  return { ok: "Done." };
}

export async function saveSettings(_: ConsoleState, f: FormData): Promise<ConsoleState> {
  const admin = await requireAdmin();
  const sql = adminDb();
  const vals: Record<string, unknown> = {};
  for (const k of ["trial_days", "grace_days", "invoice_due_days"]) { const n = Number(str(f, k)); if (!(n >= 1 && n <= 120)) return { error: `${k} must be 1–120 days` }; vals[k] = n; }
  const pb = str(f, "rentife_paybill"); if (pb && !/^\d{5,7}$/.test(pb)) return { error: "Paybill is 5–7 digits" }; vals.rentife_paybill = pb || null;
  for (const [k, v] of Object.entries(vals)) await sql`insert into public.platform_settings (key, value, updated_at) values (${k}, ${sql.json(v as never)}, now()) on conflict (key) do update set value = excluded.value, updated_at = now()`;
  await audit(admin.id, "platform_settings_changed", "platform_settings", null, vals);
  revalidatePath("/admin/settings");
  return { ok: "Settings saved." };
}

export async function addTaxConfig(_: ConsoleState, f: FormData): Promise<ConsoleState> {
  const admin = await requireAdmin();
  const sql = adminDb();
  const row = { effective_from: str(f, "effective_from"), rate_bp: Math.round(Number(str(f, "rate")) * 100), due_day: Number(str(f, "due_day")),
    band_min: Math.round(Number(str(f, "band_min")) * 100), band_max: Math.round(Number(str(f, "band_max")) * 100), non_resident_rate_bp: Math.round(Number(str(f, "nr_rate")) * 100), note: str(f, "note") };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(row.effective_from) || !(row.rate_bp > 0 && row.rate_bp < 5000) || !(row.due_day >= 1 && row.due_day <= 28) || !(row.band_max > row.band_min) || !row.note) return { error: "Check every field (and add a source note)." };
  await sql`insert into public.tax_config ${sql(row)} on conflict (effective_from) do update set rate_bp = excluded.rate_bp, due_day = excluded.due_day, band_min = excluded.band_min, band_max = excluded.band_max, non_resident_rate_bp = excluded.non_resident_rate_bp, note = excluded.note`;
  await audit(admin.id, "tax_config_changed", "tax_config", null, row);
  revalidatePath("/admin/settings");
  return { ok: "Tax configuration saved. Landlords see it from its effective date." };
}

export async function setFlag(_: ConsoleState, f: FormData): Promise<ConsoleState> {
  const admin = await requireAdmin();
  const sql = adminDb();
  const key = str(f, "key"), org = str(f, "org_id") || null, enabled = str(f, "enabled") === "1";
  if (!/^[a-z0-9_]{3,40}$/.test(key) || (org && !uuid(org))) return { error: "Flag keys are lower_case_with_underscores." };
  await sql`insert into public.feature_flags (key, org_id, enabled, updated_at) values (${key}, ${org}, ${enabled}, now()) on conflict (key, org_id) do update set enabled = excluded.enabled, updated_at = now()`;
  await audit(admin.id, "feature_flag_set", "feature_flag", null, { key, org, enabled });
  revalidatePath("/admin/settings");
  return { ok: "Flag saved." };
}

export async function announcement(_: ConsoleState, f: FormData): Promise<ConsoleState> {
  const admin = await requireAdmin();
  const sql = adminDb();
  if (str(f, "end")) { await sql`update public.announcements set ends_at = now() where id = ${str(f, "end")}`; await audit(admin.id, "announcement_ended", "announcement", str(f, "end")); }
  else {
    const msg = str(f, "message"); if (msg.length < 3) return { error: "Write the message." };
    const [{ id }] = await sql`insert into public.announcements (message, tone, ends_at) values (${msg}, ${str(f, "tone") === "warning" ? "warning" : "info"}, ${str(f, "ends_at") || null}) returning id`;
    await audit(admin.id, "announcement_created", "announcement", id, { msg });
  }
  revalidatePath("/admin/settings");
  return { ok: "Saved." };
}

/** Re-ingest a stored C2B confirmation that never became a payment (deduplicated as usual). */
export async function replayEvent(_: ConsoleState, f: FormData): Promise<ConsoleState> {
  const admin = await requireAdmin();
  const sql = adminDb();
  const id = Number(str(f, "event_id"));
  const [e] = await sql`select id, org_id, integration_id, payload, secret_ok from public.raw_mpesa_events where id = ${id} and kind = 'c2b_confirmation'`;
  if (!e?.org_id) return { error: "Only confirmations for a known organisation can be replayed." };
  const p = e.payload as Record<string, string>;
  const t = String(p.TransTime ?? ""), m = t.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/);
  const [{ v }] = await sql`select public.ingest_payment(${e.org_id}, ${e.integration_id}, ${e.id}, ${sql.json({
    provider_ref: String(p.TransID ?? ""), amount: Math.round(Number(p.TransAmount) * 100), msisdn_hash: null, msisdn_last3: String(p.MSISDN ?? "").replace(/\D/g, "").slice(-3) || null,
    payer_name: [p.FirstName, p.MiddleName, p.LastName].filter(Boolean).join(" "), bill_ref: String(p.BillRefNumber ?? ""),
    paid_at: m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}+03:00` : new Date().toISOString(), channel: "c2b" } as never)}) as v`;
  await audit(admin.id, "webhook_replayed", "raw_mpesa_event", null, { event: id, payment: v });
  revalidatePath("/admin/webhooks");
  return { ok: v ? "Replayed: the payment is queued for matching." : "Already recorded (duplicate), nothing to do." };
}
