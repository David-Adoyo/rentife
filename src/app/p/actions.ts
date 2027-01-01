"use server";

import { createHash, randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { msisdn12 } from "@/core/matching";
import { toCents } from "@/lib/money";
import { withJobsDb } from "@/lib/db/short";
import { sendDue } from "@/lib/messaging/sender";
import { requestRatiba, requestStk } from "@/lib/payments/stk";
import { PORTAL_COOKIE, cookieOptions, portalTenantId, sessionValue } from "@/lib/portal/session";

/**
 * Tenant portal actions. Each works without JavaScript (plain form posts) and acts only for the tenant in the
 * signed session cookie. Results come back as ?msg= / ?err= on the page.
 */
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const back = (kind: "msg" | "err", text: string, anchor = ""): never => redirect(`/p?${kind}=${encodeURIComponent(text)}${anchor}`);
const codeHash = (phone: string, code: string) => createHash("sha256").update(`${process.env.PORTAL_SECRET}:${phone}:${code}`).digest("hex");
const phoneHash = (phone: string) => createHash("sha256").update(`otp:${phone}`).digest("hex");

async function me() {
  const id = await portalTenantId();
  if (!id) redirect("/p/login");
  const [t] = await withJobsDb((sql) => sql`select t.id tenancy_id, t.org_id, t.status, u.unit_code from public.tenancies t join public.units u on u.id = t.unit_id
    where t.tenant_id = ${id} order by (t.status = 'ended'), t.start_date desc limit 1`);
  return { tenantId: id, tenancy: t ?? null };
}

/* ── Sign in by code ───────────────────────────────────────────────────────────────── */
export async function requestCode(f: FormData) {
  const phone = msisdn12(str(f, "phone"));
  if (!phone) redirect(`/p/login?err=${encodeURIComponent("Enter a Kenyan mobile number like 0712 345 678.")}`);
  // Same answer whether or not the number is known, so the form can't be used to find tenants.
  await withJobsDb(async (sql) => {
    const [t] = await sql`select tn.id, tn.org_id from public.tenants tn join public.tenancies te on te.tenant_id = tn.id
      where ${`+${phone}`} = any(tn.phones) and tn.archived_at is null order by (te.status = 'ended'), te.start_date desc limit 1`;
    if (!t) return;
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    const [{ ok }] = await sql`select public.portal_otp_issue(${phoneHash(phone)}, ${codeHash(phone, code)}, ${t.id}) as ok`;
    if (!ok) return;
    await sql`select public.queue_messages(${sql.json([{ org_id: t.org_id, tenant_id: t.id, kind: "otp", template: "otp", vars: { code }, dedupe_key: `otp:${Date.now()}:${t.id}` }] as never)})`;
  });
  await sendDue(10).catch(() => {});
  redirect(`/p/login?step=code&phone=${encodeURIComponent(`0${phone.slice(3)}`)}`);
}

export async function verifyCode(f: FormData) {
  const phone = msisdn12(str(f, "phone")), code = str(f, "code").replace(/\D/g, "");
  if (!phone || code.length !== 6) redirect(`/p/login?step=code&phone=${encodeURIComponent(str(f, "phone"))}&err=${encodeURIComponent("Enter the 6-digit code we sent you.")}`);
  const tenant = await withJobsDb(async (sql) => {
    const [r] = await sql`select public.portal_otp_verify(${phoneHash(phone!)}, ${codeHash(phone!, code)}) as id`;
    if (!r?.id) return null;
    const [t] = await sql`select id, portal_link_version v from public.tenants where id = ${r.id}`;
    return t;
  });
  if (!tenant) redirect(`/p/login?step=code&phone=${encodeURIComponent(str(f, "phone"))}&err=${encodeURIComponent("That code didn’t work. Check it, or ask for a new one.")}`);
  (await cookies()).set(PORTAL_COOKIE, sessionValue(tenant.id, Number(tenant.v)), cookieOptions);
  redirect("/p");
}

export async function signOut() {
  (await cookies()).delete(PORTAL_COOKIE);
  redirect("/p/login");
}

/* ── Pay ───────────────────────────────────────────────────────────────────────────────── */
export async function payNow(f: FormData) {
  const { tenancy } = await me();
  if (!tenancy) back("err", "No tenancy found.");
  let cents: number;
  try { cents = toCents(str(f, "amount")); } catch { return back("err", "Enter the amount in shillings.", "#pay"); }
  const r = await requestStk({ orgId: tenancy!.org_id, tenancyId: tenancy!.tenancy_id, unitCode: tenancy!.unit_code, phone: str(f, "phone"), amountCents: cents, by: "tenant" });
  back(r.ok ? "msg" : "err", r.message, "#pay");
}

export async function setupAutopay(f: FormData) {
  const { tenantId, tenancy } = await me();
  if (!tenancy) back("err", "No tenancy found.");
  let cents: number;
  try { cents = toCents(str(f, "amount")); } catch { return back("err", "Enter the monthly amount in shillings.", "#autopay"); }
  const [t] = await withJobsDb((sql) => sql`select full_name from public.tenants where id = ${tenantId}`);
  const r = await requestRatiba({ orgId: tenancy!.org_id, tenancyId: tenancy!.tenancy_id, unitCode: tenancy!.unit_code, phone: str(f, "phone"), amountCents: cents, start: str(f, "start"), tenantName: t.full_name });
  back(r.ok ? "msg" : "err", r.message, "#autopay");
}

/* ── My details, notice, plan, problem ─────────────────────────────────────────────────── */
export async function saveDetails(f: FormData) {
  const { tenantId } = await me();
  const lang = str(f, "lang") === "sw" ? "sw" : "en";
  const email = str(f, "email");
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) back("err", "That email address doesn’t look right.", "#details");
  await withJobsDb((sql) => sql`select public.portal_update_details(${tenantId}, ${lang}, ${f.get("whatsapp") === "on"}, ${f.get("sms") === "on"}, ${email})`);
  await withJobsDb((sql) => sql`select public.portal_set_email_updates(${tenantId}, ${f.get("email_updates") === "on"})`);
  (await cookies()).set("rentife_tl", lang, { path: "/", maxAge: 365 * 86400, sameSite: "lax" });
  back("msg", lang === "sw" ? "Imehifadhiwa." : "Saved.", "#details");
}

export async function giveNotice(f: FormData) {
  const { tenantId, tenancy } = await me();
  if (!tenancy) back("err", "No tenancy found.");
  const date = str(f, "date");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) back("err", "Choose your moving-out date.", "#vacate");
  try {
    await withJobsDb((sql) => sql`select public.portal_give_notice(${tenantId}, ${tenancy!.tenancy_id}, ${date}::date)`);
  } catch (e) { back("err", e instanceof Error && /future|already/.test(e.message) ? e.message : "That didn’t work. Please call your landlord.", "#vacate"); }
  await sendDue(10).catch(() => {});
  back("msg", "Your landlord has been told. Thank you for the notice.", "#vacate");
}

export async function acceptPlan(f: FormData) {
  const { tenantId } = await me();
  try { await withJobsDb((sql) => sql`select public.portal_accept_plan(${tenantId}, ${str(f, "plan_id")})`); }
  catch { back("err", "That plan is no longer open.", "#plan"); }
  back("msg", "Plan accepted. Reminders now follow your plan’s dates.", "#plan");
}

export async function reportProblem(f: FormData) {
  const { tenantId, tenancy } = await me();
  if (!tenancy) back("err", "No tenancy found.");
  const title = str(f, "title");
  if (title.length < 2) back("err", "Say briefly what’s wrong.", "#problem");
  const photos: string[] = [];
  const file = f.get("photo");
  if (file instanceof File && file.size) {
    if (file.size > 10_000_000 || !/^image\/(jpeg|png|webp|heic)$/.test(file.type)) back("err", "The photo must be a JPEG, PNG or WebP under 10 MB.", "#problem");
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
    const path = `${tenancy!.org_id}/${tenancy!.tenancy_id}/${Date.now()}.${file.type.split("/")[1]}`;
    const { error } = await admin.storage.from("ticket-photos").upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type });
    if (error) back("err", "The photo didn’t upload. Try again without it.", "#problem");
    photos.push(path);
  }
  let n = 0;
  try { [{ n }] = await withJobsDb((sql) => sql`select public.portal_report_problem(${tenantId}, ${tenancy!.tenancy_id}, ${title}, ${str(f, "text")}, ${photos}) as n`); }
  catch (e) { back("err", e instanceof Error && /Too many/.test(e.message) ? e.message : "That didn’t work. Please call your landlord.", "#problem"); }
  back("msg", `Sent. Your request number is #${n}.`, "#problem");
}

export async function ticketFeedback(f: FormData) {
  const { tenantId } = await me();
  const ok = str(f, "ok") === "1";
  try { await withJobsDb((sql) => sql`select public.portal_ticket_feedback(${tenantId}, ${Number(str(f, "number"))}, ${ok}, ${str(f, "note")})`); }
  catch (e) { back("err", e instanceof Error && /72 hours/.test(e.message) ? e.message : "That didn’t work.", "#problem"); }
  back("msg", ok ? "Thank you for confirming." : "Reopened: your landlord has been told it isn’t fixed.", "#problem");
}

export async function ackInspection(f: FormData) {
  const { tenantId } = await me();
  try { await withJobsDb((sql) => sql`select public.portal_ack_inspection(${tenantId}, ${str(f, "id")})`); }
  catch { back("err", "That report was already acknowledged.", "#inspections"); }
  back("msg", "Thank you. You’ve acknowledged the inspection report.", "#inspections");
}
