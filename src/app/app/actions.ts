"use server";

import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { appContext, ORG_COOKIE } from "@/lib/app/context";
import { kePhone, toCents } from "@/lib/money";
import { moveOutCredit, periodOf, todayKE } from "@/core/billing";
import { siteUrl } from "@/lib/app/safe-next";
import type { ActionResult } from "@/components/app/ActionForm";
import { createClient } from "@supabase/supabase-js";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const int = (f: FormData, k: string) => Number.parseInt(str(f, k), 10);
const fail = (error: string): ActionResult => ({ error });
/** Postgres/RLS errors → plain English, without leaking internals. */
function dbError(e: { message: string; code?: string } | null, fallback: string): ActionResult {
  if (!e) return fail(fallback);
  if (e.code === "23505") return fail("That already exists: choose a different name or code.");
  if (e.code === "42501" || /row-level security/i.test(e.message)) return fail("You don’t have permission to do that.");
  if (e.code === "23514") return fail("Some details aren’t valid. Check the form and try again.");
  return fail(e.message.length < 140 ? e.message : fallback);
}

/* ── Organisation ─────────────────────────────────────────────────────────── */
export async function createOrganisation(_: ActionResult, f: FormData): Promise<ActionResult> {
  const name = str(f, "name"), fullName = str(f, "full_name"), type = str(f, "type");
  if (name.length < 2) return fail("Enter your organisation’s name.");
  if (fullName.length < 2) return fail("Enter your name.");
  if (!["individual", "family", "agency"].includes(type)) return fail("Choose what kind of landlord you are.");
  if (str(f, "phone") && !kePhone(str(f, "phone"))) return fail("Enter a Kenyan mobile number, like 0712 345 678, or leave it blank.");
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc("create_organisation", { p_name: name, p_type: type, p_full_name: fullName });
  if (error) return dbError(error, "Could not create your organisation.");
  const jar = await cookies();
  jar.set(ORG_COOKIE, data as string, { path: "/", httpOnly: true, sameSite: "lax", secure: true, maxAge: 60 * 60 * 24 * 365 });
  // Signed up through a referral link: record it (the database checks the code and refuses self-referrals).
  const ref = jar.get("rentife_ref")?.value;
  if (ref) { await supabase.rpc("claim_referral", { p_org: data as string, p_code: ref }); jar.delete("rentife_ref"); }
  const phoneRaw = str(f, "phone"), phone = phoneRaw ? kePhone(phoneRaw) : null;
  if (phone) await supabase.from("organisations").update({ contact_phone: phone }).eq("id", data as string);
  redirect("/app/onboarding?step=2");
}

export async function switchOrg(f: FormData) {
  (await cookies()).set(ORG_COOKIE, str(f, "org_id"), { path: "/", httpOnly: true, sameSite: "lax", secure: true, maxAge: 60 * 60 * 24 * 365 });
  redirect("/app");
}

/* ── Property branding ────────────────────────────────────────────────────── */
type LogoFile = { buf: Buffer; ext: "png" | "jpg"; type: "image/png" | "image/jpeg" };
/** Checks an uploaded logo by its bytes, not its name: PNG or JPEG, at most 2 MB. */
async function readLogo(f: FormData): Promise<LogoFile | null | string> {
  const file = f.get("logo");
  if (!(file instanceof File) || !file.size) return null;
  if (file.size > 2_097_152) return "The logo must be smaller than 2 MB.";
  const buf = Buffer.from(await file.arrayBuffer());
  if (buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return { buf, ext: "png", type: "image/png" };
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { buf, ext: "jpg", type: "image/jpeg" };
  return "Upload the logo as a PNG or JPEG image.";
}
function readColor(f: FormData): string | null | false {
  const c = str(f, "brand_color").toLowerCase();
  if (!c) return null;
  return /^#[0-9a-f]{6}$/.test(c) ? c : false;
}
async function storeLogo(orgId: string, propertyId: string, logo: LogoFile): Promise<string | null> {
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const path = `${orgId}/${propertyId}-${Date.now()}.${logo.ext}`;
  const { error } = await admin.storage.from("property-logos").upload(path, logo.buf, { contentType: logo.type, cacheControl: "31536000" });
  return error ? null : path;
}
async function dropLogo(path: string | null | undefined) {
  if (!path) return;
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  await admin.storage.from("property-logos").remove([path]);
}

export async function saveBranding(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, org, can } = await appContext();
  if (!can.edit) return fail("Only owners and managers can change a property’s branding.");
  const id = str(f, "property_id");
  // RLS: only properties this person may manage are returned.
  const { data: prop } = await supabase.from("properties").select("id, logo_path").eq("id", id).eq("org_id", org.id).maybeSingle();
  if (!prop) return fail("You don’t have permission to change this property.");
  const logo = await readLogo(f);
  if (typeof logo === "string") return fail(logo);
  const color = readColor(f);
  if (color === false) return fail("Pick a colour from the list or the colour picker.");
  const patch: Record<string, unknown> = { brand_color: color };
  if (logo) {
    const path = await storeLogo(org.id, id, logo);
    if (!path) return fail("The logo didn’t upload. Try again.");
    patch.logo_path = path;
  } else if (str(f, "remove_logo") === "1") patch.logo_path = null;
  const { data, error } = await supabase.from("properties").update(patch).eq("id", id).select("id");
  if (error) return dbError(error, "Could not save the branding.");
  if (!data?.length) return fail("You don’t have permission to change this property.");
  if ("logo_path" in patch && prop.logo_path) await dropLogo(prop.logo_path);
  revalidatePath("/app/properties"); revalidatePath(`/app/properties/${id}`);
  return { ok: true, message: "Branding saved. Receipts, the how-to-pay notice and the tenant portal now use it." };
}

/* ── Properties and units ─────────────────────────────────────────────────── */
export async function createProperty(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, org } = await appContext();
  const name = str(f, "name");
  if (name.length < 2) return fail("Enter the property’s name.");
  let prefix = str(f, "code_prefix").toUpperCase().replace(/[^A-Z]/g, "");
  if (!prefix) {
    const { data, error } = await supabase.rpc("suggest_prefix", { p_org: org.id, p_name: name });
    if (error) return dbError(error, "Could not create a unit-code prefix.");
    prefix = data as string;
  }
  if (!/^[A-Z]{2,5}$/.test(prefix)) return fail("The unit-code prefix must be 2 to 5 letters, like SUN.");
  const dueDay = int(f, "default_due_day") || 5;
  const logo = await readLogo(f);
  if (typeof logo === "string") return fail(logo);
  const color = readColor(f);
  if (color === false) return fail("Pick a colour from the list or the colour picker.");
  const { data, error } = await supabase.from("properties").insert({ brand_color: color,
    org_id: org.id, name, code_prefix: prefix, estate: str(f, "estate"), county: str(f, "county"),
    type: str(f, "type") || "residential", default_due_day: dueDay, owner_id: str(f, "owner_id") || null,
  }).select("id").single();
  if (error) return dbError(error, "Could not add the property.");
  if (logo) { const path = await storeLogo(org.id, data.id, logo); if (path) await supabase.from("properties").update({ logo_path: path }).eq("id", data.id); }
  revalidatePath("/app", "layout");
  if (str(f, "then") === "onboarding") {
    await supabase.rpc("set_onboarding_step", { p_org: org.id, p_step: 3, p_done: false });
    redirect(`/app/onboarding?step=3&property=${data.id}`);
  }
  redirect(`/app/properties/${data.id}`);
}

export async function createUnits(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, org } = await appContext();
  const propertyId = str(f, "property_id");
  const type = str(f, "type") || "other";
  let rent: number, deposit: number;
  try { rent = toCents(str(f, "rent") || 0); deposit = toCents(str(f, "deposit") || 0); } catch { return fail("Enter rent and deposit as numbers, e.g. 15000."); }

  // Either one label ("B4") or a range ("B" from 1 to 12 → B1…B12).
  const single = str(f, "label").toUpperCase();
  const prefix = str(f, "range_prefix").toUpperCase(), from = int(f, "range_from"), to = int(f, "range_to");
  let labels: string[];
  if (single) labels = [single];
  else if (Number.isInteger(from) && Number.isInteger(to) && to >= from) {
    if (to - from > 199) return fail("Add at most 200 units at a time.");
    labels = Array.from({ length: to - from + 1 }, (_, i) => `${prefix}${from + i}`);
  } else return fail("Enter a unit label, or a range like B 1 to 12.");
  if (labels.some((l) => !/^[A-Z0-9-]{1,20}$/.test(l))) return fail("Unit labels can use letters, numbers and dashes only.");

  const { error } = await supabase.from("units").insert(labels.map((label) => ({
    org_id: org.id, property_id: propertyId, label, unit_code: "", type, rent_amount: rent, deposit_amount: deposit, floor: str(f, "floor"),
  })));
  if (error) return dbError(error, "Could not add the units.");
  revalidatePath(`/app/properties/${propertyId}`);
  return { ok: true, message: labels.length === 1 ? `Unit ${labels[0]} added.` : `${labels.length} units added (${labels[0]} to ${labels.at(-1)}).` };
}

export async function updateUnit(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase } = await appContext();
  const id = str(f, "id");
  let rent: number, deposit: number;
  try { rent = toCents(str(f, "rent")); deposit = toCents(str(f, "deposit") || 0); } catch { return fail("Enter amounts as numbers."); }
  const patch: Record<string, unknown> = { rent_amount: rent, deposit_amount: deposit, type: str(f, "type") };
  const status = str(f, "status");
  if (status === "maintenance" || status === "vacant") patch.status = status; // occupied/notice follow tenancies
  const { data, error } = await supabase.from("units").update(patch).eq("id", id).select("property_id");
  if (error) return dbError(error, "Could not save the unit.");
  if (!data?.length) return fail("You don’t have permission to change this unit.");
  revalidatePath(`/app/properties/${data[0].property_id}`);
  return { ok: true, message: "Saved." };
}

export async function addAlias(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, org } = await appContext();
  const code = str(f, "code").toUpperCase();
  if (!/^[A-Z0-9 -]{1,24}$/.test(code)) return fail("Use letters, numbers, spaces or dashes.");
  const { error } = await supabase.from("unit_codes").insert({ org_id: org.id, unit_id: str(f, "unit_id"), code, is_primary: false });
  if (error) return error.code === "23505" ? fail(`Another unit already answers to “${code}”.`) : dbError(error, "Could not add the alternative code.");
  revalidatePath(`/app/properties/${str(f, "property_id")}`);
  return { ok: true, message: `Payments with account “${code}” will now match this unit.` };
}

/* ── Owners (agency mode) ─────────────────────────────────────────────────── */
export async function createOwner(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, org } = await appContext();
  const fullName = str(f, "full_name");
  const phoneRaw = str(f, "phone"), phone = phoneRaw ? kePhone(phoneRaw) : null;
  if (fullName.length < 2) return fail("Enter the owner’s name.");
  if (phoneRaw && !phone) return fail("Enter a Kenyan mobile number, like 0712 345 678.");
  const { error } = await supabase.from("owners").insert({
    org_id: org.id, full_name: fullName, phone, email: str(f, "email").toLowerCase() || null,
    residency: str(f, "residency") === "non_resident" ? "non_resident" : "resident",
  });
  if (error) return dbError(error, "Could not add the owner.");
  revalidatePath("/app/team");
  return { ok: true, message: `${fullName} added.` };
}

/* ── Tenants and tenancies ────────────────────────────────────────────────── */
export async function createTenant(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, org } = await appContext();
  const fullName = str(f, "full_name");
  const phones = [str(f, "phone"), str(f, "phone2")].filter(Boolean);
  const normalised = phones.map(kePhone);
  if (fullName.length < 2) return fail("Enter the tenant’s full name.");
  if (!phones.length) return fail("Add at least one phone number: we match M-Pesa payments by it.");
  if (normalised.some((p) => !p)) return fail("Phone numbers must be Kenyan mobiles, like 0712 345 678.");
  const last4 = str(f, "national_id_last4");
  if (last4 && !/^\d{4}$/.test(last4)) return fail("Only the last 4 digits of the ID number are stored.");
  const { error } = await supabase.from("tenants").insert({
    org_id: org.id, full_name: fullName, phones: normalised, email: str(f, "email").toLowerCase() || null,
    national_id_last4: last4 || null, preferred_language: str(f, "preferred_language") === "sw" ? "sw" : "en",
    consent_sms: f.get("consent_sms") === "on", consent_whatsapp: f.get("consent_whatsapp") === "on",
  });
  if (error) return dbError(error, "Could not add the tenant.");
  revalidatePath("/app/tenants");
  return { ok: true, message: `${fullName} added. Now move them into a unit.` };
}

/** Correct a tenant's email or WhatsApp agreement. A tenant who turned emails off stays off (db/040). */
export async function updateTenantContact(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, org, can } = await appContext();
  if (!can.edit) return fail("Only owners and managers can change this.");
  const email = str(f, "email").toLowerCase();
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("Enter a valid email address, or leave it blank.");
  const { data, error } = await supabase.from("tenants").update({ email: email || null, consent_whatsapp: f.get("consent_whatsapp") === "on" }).eq("id", str(f, "tenant_id")).eq("org_id", org.id).select("id");
  if (error) return dbError(error, "Could not save the contact details.");
  if (!data?.length) return fail("You don’t have permission to change this tenant.");
  revalidatePath("/app", "layout");
  return { ok: true, message: "Contact details saved." };
}

export async function startTenancy(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, org } = await appContext();
  const unitId = str(f, "unit_id"), tenantId = str(f, "tenant_id"), start = str(f, "start_date");
  if (!unitId) return fail("Choose a vacant unit.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return fail("Choose a start date.");
  const { data: unit } = await supabase.from("units").select("rent_amount, deposit_amount, property_id, properties(default_due_day, default_grace_days)").eq("id", unitId).single();
  if (!unit) return fail("You don’t have permission to use that unit.");
  const props = unit.properties as unknown as { default_due_day: number; default_grace_days: number };
  let rent = unit.rent_amount as number, deposit = unit.deposit_amount as number;
  try { if (str(f, "rent")) rent = toCents(str(f, "rent")); if (str(f, "deposit")) deposit = toCents(str(f, "deposit")); } catch { return fail("Enter amounts as numbers."); }
  const dueDay = int(f, "due_day") || props.default_due_day;
  const { error } = await supabase.from("tenancies").insert({
    org_id: org.id, unit_id: unitId, tenant_id: tenantId, start_date: start, rent_amount: rent, deposit_amount: deposit,
    due_day: dueDay, grace_days: props.default_grace_days,
  });
  if (error) return error.code === "23505" ? fail("That unit already has a tenant.") : dbError(error, "Could not start the tenancy.");
  revalidatePath("/app", "layout");
  return { ok: true, message: "Moved in." };
}

export async function endTenancy(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase } = await appContext();
  const end = str(f, "end_date") || todayKE();
  const id = str(f, "tenancy_id");
  const { data, error } = await supabase.from("tenancies").update({ status: "ended", end_date: end }).eq("id", id).select("id, start_date, rent_amount, billing_frequency");
  if (error) return dbError(error, "Could not end the tenancy.");
  if (!data?.length) return fail("You don’t have permission to do that.");
  const credited = await creditUnusedDays(supabase, data[0], end);
  revalidatePath("/app", "layout");
  return { ok: true, message: `Tenancy ended; the unit is now vacant.${credited ? ` Credited KSh ${(credited / 100).toLocaleString("en-KE")} for unused days.` : ""}` };
}

/** If a monthly tenancy's final month was already charged in full, give back the unused days. Returns the credit in cents. */
async function creditUnusedDays(supabase: Awaited<ReturnType<typeof appContext>>["supabase"],
  t: { id: string; start_date: string; rent_amount: number; billing_frequency: string }, end: string): Promise<number> {
  if (t.billing_frequency !== "monthly") return 0;
  const { data: ch } = await supabase.from("charges").select("amount").eq("tenancy_id", t.id).eq("source", "billing_run").eq("charge_type", "rent").eq("period", periodOf(end)).maybeSingle();
  if (!ch) return 0;
  const credited = moveOutCredit(ch.amount, t.rent_amount, t.start_date, end);
  if (credited <= 0) return 0;
  const { error } = await supabase.rpc("make_adjustment", { p_tenancy: t.id, p_kind: "credit_note", p_amount: credited, p_charge: null, p_reason: `Unused days after moving out on ${end}` });
  return error ? 0 : credited;
}

/**
 * Declare a unit vacated from the unit itself (owner, manager or caretaker: db/037). Ends its tenancy, cancels the
 * messages still queued for that tenant, and from the next Rentife invoice the unit is not billed.
 * Owners and managers also get the unused-days credit; caretakers never touch money.
 */
export async function vacateUnit(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, role } = await appContext();
  if (!["owner", "manager", "caretaker"].includes(role)) return fail("Only the owner, a manager or the caretaker can do this.");
  const unitId = str(f, "unit_id"), end = str(f, "end_date") || todayKE();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(end)) return fail("Choose the move-out date.");
  if (f.get("confirm") !== "yes") return fail("Tick the box to confirm the tenant has moved out.");
  const { data: tenancyId, error } = await supabase.rpc("vacate_unit", { p_unit: unitId, p_end: end });
  if (error) return fail(error.message.includes("permission") || error.message.includes("current tenant") || error.message.includes("move-out date") ? error.message : "Could not mark the unit vacated.");
  let credited = 0;
  if (role !== "caretaker" && tenancyId) {
    const { data: t } = await supabase.from("tenancies").select("id, start_date, rent_amount, billing_frequency").eq("id", tenancyId as string).maybeSingle();
    if (t) credited = await creditUnusedDays(supabase, t, end);
  }
  revalidatePath("/app", "layout");
  return { ok: true, message: `Unit marked vacated from ${end}. It won’t be billed on your next Rentife invoice, and the tenant gets no more reminders.${credited ? ` Credited KSh ${(credited / 100).toLocaleString("en-KE")} for unused days.` : ""}` };
}

/* ── Team ─────────────────────────────────────────────────────────────────── */
const ROLES = ["manager", "accountant", "caretaker", "passive_owner"];

export async function inviteMember(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, org, user } = await appContext();
  const email = str(f, "email").toLowerCase(), role = str(f, "role");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("Enter a valid email address.");
  if (!ROLES.includes(role)) return fail("Choose a role.");
  const scope = f.getAll("property_scope").map(String).filter(Boolean);
  const ownerId = str(f, "owner_id") || null;
  if (role === "passive_owner" && !ownerId) return fail("Choose which owner record this person represents.");
  if (role === "caretaker" && !scope.length) return fail("Choose at least one property for the caretaker.");

  const token = randomBytes(32).toString("base64url");
  const { error } = await supabase.from("invitations").insert({
    org_id: org.id, email, role, property_scope: scope.length ? scope : null, owner_id: role === "passive_owner" ? ownerId : null,
    token_hash: createHash("sha256").update(token).digest("hex"), invited_by: user.id,
  });
  if (error) return dbError(error, "Could not create the invitation.");
  const link = `${siteUrl()}/invite/${token}`;
  const sent = await sendInviteEmail(email, org.name, role, link);
  revalidatePath("/app/team");
  return { ok: true, message: sent ? `Invitation emailed to ${email}.` : `Email isn’t set up yet. Send this link to ${email}: ${link}` };
}

async function sendInviteEmail(to: string, orgName: string, role: string, link: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const roleText = { manager: "a manager", accountant: "an accountant", caretaker: "a caretaker", passive_owner: "a property owner" }[role] ?? "a member";
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "Rentife <no-reply@rentife.co.ke>",
      to,
      subject: `You’ve been invited to ${orgName} on Rentife`,
      html: `<div style="font-family:Helvetica,Arial,sans-serif;max-width:520px;margin:auto;color:#1a1219">
        <div style="background:#4a2052;padding:20px 28px;border-radius:20px 20px 0 0"><img src="https://rentife.co.ke/brand/rentife-wordmark-white.png" alt="Rentife" width="120"></div>
        <div style="background:#fff;padding:28px;border:1px solid #e6dde0;border-top:0;border-radius:0 0 20px 20px">
        <h1 style="font-size:22px;margin:0 0 12px">You’ve been invited</h1>
        <p style="font-size:16px;line-height:1.6;color:#4a3f48">${esc(orgName)} has invited you to join their Rentife account as ${roleText}.</p>
        <p style="margin:24px 0"><a href="${link}" style="background:#4a2052;color:#fff;text-decoration:none;font-weight:600;padding:14px 26px;border-radius:999px;display:inline-block">Accept invitation</a></p>
        <p style="font-size:13px;color:#6b5c68">The link works once and expires in 7 days. If you weren’t expecting this, you can ignore it.</p></div></div>`,
    }),
  });
  return res.ok;
}

export async function revokeInvite(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase } = await appContext();
  const { error } = await supabase.from("invitations").delete().eq("id", str(f, "id"));
  if (error) return dbError(error, "Could not cancel the invitation.");
  revalidatePath("/app/team");
  return { ok: true };
}

export async function updateMember(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase } = await appContext();
  const role = str(f, "role");
  if (![...ROLES, "owner"].includes(role)) return fail("Choose a role.");
  const scope = f.getAll("property_scope").map(String).filter(Boolean);
  const { data, error } = await supabase.from("memberships")
    .update({ role, property_scope: scope.length ? scope : null, two_factor_required: role === "owner" || role === "manager" })
    .eq("id", str(f, "id")).select("id");
  if (error) return /owner/i.test(error.message) ? fail("An organisation must keep at least one owner.") : dbError(error, "Could not update the member.");
  if (!data?.length) return fail("You don’t have permission to do that.");
  revalidatePath("/app/team");
  return { ok: true, message: "Saved." };
}

export async function removeMember(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase } = await appContext();
  const { data, error } = await supabase.from("memberships").delete().eq("id", str(f, "id")).select("id");
  if (error) return /owner/i.test(error.message) ? fail("An organisation must keep at least one owner.") : dbError(error, "Could not remove the member.");
  if (!data?.length) return fail("You don’t have permission to do that.");
  revalidatePath("/app/team");
  return { ok: true, message: "Removed." };
}
