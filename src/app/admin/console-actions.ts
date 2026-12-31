"use server";

import { revalidatePath } from "next/cache";
import { adminDb, audit } from "@/lib/admin/db";
import { requireAdmin } from "@/lib/admin/session";
import { buildIssue, earliestEffectivePeriod, isVersion, PRICING, quote } from "@/core/pricing";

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

/** Void a referral credit obtained through misuse (Terms 8.3). Only unused (pending or earned) referrals. */
export async function voidReferral(_: ConsoleState, f: FormData): Promise<ConsoleState> {
  const admin = await requireAdmin();
  const sql = adminDb();
  const id = str(f, "referral_id"), reason = str(f, "reason");
  if (!uuid(id)) return { error: "Bad referral" };
  if (reason.length < 5) return { error: "Give a reason (at least 5 characters)." };
  try {
    const [r] = await sql`select public.admin_void_referral(${id}, ${reason}) done`;
    if (!r?.done) return { error: "Only an unused referral (signed up or free month earned) can be voided." };
  } catch (e) {
    if (String((e as Error).message).includes("admin_void_referral")) return { error: "Voiding isn’t switched on yet: database update db/035 still needs to be applied." };
    throw e;
  }
  await audit(admin.id, "referral_voided", "referral", id, { reason });
  revalidatePath("/admin/referrals");
  return { ok: "Voided. No free month will be given for it." };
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

/* ── Data subject requests (Kenya Data Protection Act; Rentife is the landlord's processor for tenant data) ── */
export async function logPrivacyRequest(_: ConsoleState, f: FormData): Promise<ConsoleState> {
  const admin = await requireAdmin();
  const sql = adminDb();
  const tenant = str(f, "tenant_id"), kind = str(f, "kind");
  if (!uuid(tenant) || !["access", "correction", "deletion"].includes(kind)) return { error: "Choose the tenant and the kind of request." };
  const [t] = await sql`select id, org_id from public.tenants where id = ${tenant}`;
  if (!t) return { error: "Tenant not found." };
  const [r] = await sql`insert into public.privacy_requests (org_id, tenant_id, kind, received_via) values (${t.org_id}, ${tenant}, ${kind}, ${str(f, "received_via").slice(0, 200)}) returning id`;
  await audit(admin.id, "privacy_request_logged", "tenant", tenant, { kind, request: r.id });
  revalidatePath("/admin/privacy");
  return { ok: "Logged. The Kenya Data Protection Act expects an answer without delay; agree the reply with the landlord." };
}

export async function erasePrivacy(_: ConsoleState, f: FormData): Promise<ConsoleState> {
  const admin = await requireAdmin();
  const sql = adminDb();
  const req = str(f, "request_id");
  if (!uuid(req) || str(f, "confirm") !== "ERASE") return { error: "Type ERASE to confirm." };
  const [r] = await sql`select tenant_id, kind, status from public.privacy_requests where id = ${req}`;
  if (!r || r.kind !== "deletion" || r.status !== "open") return { error: "Only open deletion requests can be carried out." };
  try { await sql`select public.privacy_erase(${r.tenant_id}, ${req})`; }
  catch (e) { return { error: e instanceof Error ? e.message : "Couldn’t erase." }; }
  await audit(admin.id, "privacy_tenant_erased", "tenant", r.tenant_id, { request: req });
  revalidatePath("/admin/privacy");
  return { ok: "Personal details erased. Rent and payment records are kept, as the law requires." };
}

export async function closePrivacyRequest(_: ConsoleState, f: FormData): Promise<ConsoleState> {
  const admin = await requireAdmin();
  const sql = adminDb();
  const req = str(f, "request_id"), status = str(f, "status"), outcome = str(f, "outcome").slice(0, 1000);
  if (!uuid(req) || !["completed", "refused"].includes(status) || outcome.length < 5) return { error: "Say what was done (or why it was refused)." };
  await sql`update public.privacy_requests set status = ${status}, outcome = ${outcome}, completed_at = now() where id = ${req} and status = 'open'`;
  await audit(admin.id, `privacy_request_${status}`, "privacy_request", req, { outcome });
  revalidatePath("/admin/privacy");
  return { ok: "Closed." };
}

/**
 * Schedule a pricing change for one organisation (pricing v2 migration, or an agreed custom quote).
 * Never immediate: it takes effect with the first invoice for the effective month, and only once staff confirm
 * the customer was told in writing. One scheduled change per organisation; history is kept and never edited.
 */
export async function schedulePricingChange(_: ConsoleState, f: FormData): Promise<ConsoleState> {
  const admin = await requireAdmin();
  const sql = adminDb();
  const org = str(f, "org_id"), to = str(f, "to_version"), period = str(f, "effective_period"), reason = str(f, "reason");
  const customKes = str(f, "custom_rate");
  if (!uuid(org)) return { error: "Bad organisation" };
  if (!isVersion(to)) return { error: "Choose the pricing to move to." };
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return { error: "Effective month must look like 2027-02." };
  if (reason.length < 5) return { error: "Give a reason (at least 5 characters), e.g. “Agreed by email on 3 Jan”." };
  if (f.get("customer_notified") !== "yes") return { error: "Confirm the customer has been told in writing before scheduling a change." };
  const custom = customKes ? Math.round(Number(customKes) * 100) : null;
  if (customKes && !(custom! >= 100 && custom! <= 100000)) return { error: "Custom rate must be KSh 1–1,000 per occupied unit." };
  const [s] = await sql`select s.pricing_version, s.custom_unit_price, s.last_invoiced_period,
    (select count(*)::int from public.units u where u.org_id = s.org_id and u.status in ('occupied', 'notice') and u.archived_at is null) units
    from public.subscriptions s where s.org_id = ${org}`;
  if (!s) return { error: "Organisation has no subscription record." };
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
  const before = quote(s.units, isVersion(s.pricing_version) ? s.pricing_version : "v1", s.custom_unit_price != null ? Number(s.custom_unit_price) / 100 : null);
  // Terms §7: at least 30 days' written notice, and never repricing an invoice already issued.
  const earliest = earliestEffectivePeriod(today, s.last_invoiced_period, !before.needsQuote);
  if (period < earliest) return { error: `The earliest effective month is ${earliest} (30 days’ notice under the Terms, and invoices up to ${s.last_invoiced_period ?? "now"} are already issued).` };
  if (to === s.pricing_version && custom === (s.custom_unit_price == null ? null : Number(s.custom_unit_price))) return { error: "That is already this organisation’s pricing." };
  const after = quote(s.units, to, custom != null ? custom / 100 : null);
  try {
    const [row] = await sql`insert into public.pricing_changes (org_id, from_version, to_version, from_custom_unit_price, to_custom_unit_price, units_at_schedule,
        from_monthly, to_monthly, effective_period, reason, customer_notified, created_by)
      values (${org}, ${s.pricing_version}, ${to}, ${s.custom_unit_price}, ${custom}, ${s.units},
        ${before.monthly == null ? null : Math.round(before.monthly * 100)}, ${after.monthly == null ? null : Math.round(after.monthly * 100)},
        ${period}, ${reason}, true, ${admin.id}) returning id`;
    await audit(admin.id, "pricing_change_scheduled", "organisation", org, { change: row.id, from: s.pricing_version, to, custom_unit_price: custom, effective_period: period, units: s.units, from_monthly: before.monthly, to_monthly: after.monthly, reason });
  } catch (e) {
    if (String((e as Error).message).includes("pricing_changes_one_scheduled")) return { error: "This organisation already has a scheduled change. Cancel it first." };
    throw e;
  }
  revalidatePath(`/admin/orgs/${org}`);
  return { ok: `Scheduled from ${period}. The customer sees it on their Plan page.` };
}

export async function cancelPricingChange(_: ConsoleState, f: FormData): Promise<ConsoleState> {
  const admin = await requireAdmin();
  const sql = adminDb();
  const org = str(f, "org_id"), id = str(f, "change_id");
  if (!uuid(org) || !uuid(id)) return { error: "Bad request" };
  const rows = await sql`update public.pricing_changes set status = 'cancelled', cancelled_at = now(), cancelled_by = ${admin.id} where id = ${id} and org_id = ${org} and status = 'scheduled' returning id`;
  if (!rows.length) return { error: "That change is no longer scheduled (it may have been applied)." };
  await audit(admin.id, "pricing_change_cancelled", "organisation", org, { change: id });
  revalidatePath(`/admin/orgs/${org}`);
  return { ok: "Scheduled change cancelled." };
}

/**
 * Staff invoicing: issue one organisation's Rentife invoice for a month from the number of units staff enter, priced
 * with the same code as the monthly job (current standard rates unless staff choose legacy; any agreed custom rate, the minimum,
 * VAT while Rentife is VAT-registered; an earned referral free month still applies). One invoice per organisation per
 * month: the daily job then skips that month. The owners are emailed the amount and a link to pay. Audited.
 */
export async function issueInvoice(_: ConsoleState, f: FormData): Promise<ConsoleState> {
  const admin = await requireAdmin();
  const sql = adminDb();
  const org = str(f, "org_id"), period = str(f, "period"), units = Number(str(f, "units"));
  const chosen = str(f, "version") || PRICING.current;
  if (!isVersion(chosen)) return { error: "Choose the pricing to use." };
  if (!uuid(org)) return { error: "Bad organisation" };
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return { error: "Month must look like 2027-02." };
  if (!Number.isInteger(units) || units < 1 || units > 100000) return { error: "Enter the number of units to bill (a whole number, at least 1)." };
  if (f.get("confirm") !== "yes") return { error: "Tick the box to confirm the invoice before sending." };
  const [s] = await sql`select s.status, s.pricing_version, s.custom_unit_price, o.name, o.is_demo from public.subscriptions s join public.organisations o on o.id = s.org_id where s.org_id = ${org}`;
  if (!s) return { error: "Organisation has no subscription record." };
  const [dup] = await sql`select number from public.rentife_invoices where org_id = ${org} and period = ${period} and status <> 'void'`;
  if (dup) return { error: `This organisation already has invoice ${dup.number} for ${period}.` };
  const settings = Object.fromEntries((await sql`select key, value from public.platform_settings`).map((r) => [r.key, r.value]));
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
  const due = new Date(`${today}T00:00:00Z`); due.setUTCDate(due.getUTCDate() + Number(settings.invoice_due_days ?? 7));
  const built = buildIssue({
    period, today, dueDate: due.toISOString().slice(0, 10), units,
    version: chosen, customUnitPriceCents: s.custom_unit_price == null ? null : Number(s.custom_unit_price),
    change: null, first: false, vatRegistered: settings.vat_registered === true, vatRate: Number(settings.vat_rate ?? PRICING.vatRate),
  });
  if (!built) return { error: "200+ units on standard pricing need an agreed custom rate first (schedule one under Pricing)." };
  // Keep the subscription's status; subscription_apply records the invoice and the invoiced month.
  await sql`select public.subscription_apply(${org}, ${s.status}, ${sql.json(built as never)})`;
  const [inv] = await sql`select id, number, amount from public.rentife_invoices where org_id = ${org} and period = ${period}`;
  if (!inv) return { error: "The invoice wasn’t created. Try again." };
  let emailed = 0;
  if (process.env.RESEND_API_KEY && !s.is_demo) {
    const owners = await sql`select p.email from public.memberships m join public.profiles p on p.user_id = m.user_id where p.email is not null and m.org_id = ${org} and m.role = 'owner'`;
    const amount = (Number(inv.amount) / 100).toLocaleString("en-KE");
    for (const o of owners) {
      const r = await fetch("https://api.resend.com/emails", { method: "POST", signal: AbortSignal.timeout(10000),
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: "Rentife <no-reply@rentife.co.ke>", to: o.email, subject: `Rentife invoice ${inv.number}: KSh ${amount}`,
          html: `<p>Your Rentife invoice ${inv.number} for ${period} is KSh ${amount} (${units} occupied unit${units === 1 ? "" : "s"}), due ${built.due_date}.</p>` +
            `<p><a href="https://rentife.co.ke/app/subscription">View and pay online</a>. Payment options are shown on that page.</p>` }) }).catch(() => null);
      if (r?.ok) emailed++;
    }
  }
  await audit(admin.id, "rentife_invoice_issued_manually", "organisation", org, { invoice: inv.number, period, units, pricing_version: chosen, amount: Number(inv.amount), emailed });
  revalidatePath(`/admin/orgs/${org}`);
  revalidatePath("/admin/invoicing");
  return { ok: `Invoice ${inv.number} sent: KSh ${(Number(inv.amount) / 100).toLocaleString("en-KE")}.${emailed ? ` Emailed to ${emailed} owner${emailed === 1 ? "" : "s"}.` : " No email sent (no owner email, a demo organisation, or email isn’t set up)."} The customer sees it on their Plan page.` };
}
