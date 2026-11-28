import "server-only";
import { createHmac } from "node:crypto";
import { siteUrl } from "@/lib/app/safe-next";
import { msisdn12 } from "@/core/matching";
import { withPaymentsDb } from "./db";
import { DarajaError, ratibaCreate, stkPush, stkQuery, type StkCreds } from "./daraja";

/** Callback path key for STK/Ratiba results: derived per integration, so nothing secret is stored. */
export const stkHookKey = (integrationId: string) => createHmac("sha256", process.env.JOBS_SECRET ?? "").update(`stk:${integrationId}`).digest("base64url").slice(0, 32);

async function credsFor(orgId: string): Promise<{ id: string; creds: StkCreds } | null> {
  return withPaymentsDb(async (sql) => {
    const [i] = await sql`select id from public.payment_integrations where org_id = ${orgId} and status in ('connected', 'registered') and passkey_id is not null`;
    if (!i) return null;
    const [c] = await sql`select * from app.daraja_credentials(${i.id})`;
    if (!c?.consumer_key || !c?.passkey) return null;
    return { id: i.id, creds: { environment: c.environment, consumer_key: c.consumer_key, consumer_secret: c.consumer_secret, shortcode: c.shortcode, provider: c.provider, passkey: c.passkey } };
  });
}

/**
 * Start an M-Pesa prompt for a tenancy. The caller must already have checked who may ask (the tenant in the
 * portal, or an owner/manager). Returns a plain-English result.
 */
export async function requestStk(opts: { orgId: string; tenancyId: string; unitCode: string; phone: string; amountCents: number; by: "tenant" | "landlord" | "reminder" }):
  Promise<{ ok: boolean; message: string }> {
  const phone = msisdn12(opts.phone);
  if (!phone) return { ok: false, message: "Enter a Safaricom number like 0712 345 678." };
  const amount = Math.round(opts.amountCents / 100);
  if (amount < 1 || amount > 250000) return { ok: false, message: "Enter an amount between KSh 1 and KSh 250,000." };
  const c = await credsFor(opts.orgId);
  if (!c) return { ok: false, message: "Paying from this page isn’t switched on yet. Please pay with the Paybill details below." };
  try {
    const r = await stkPush(c.creds, { amount, phone, account: opts.unitCode, callbackUrl: `${siteUrl()}/api/hooks/stk/${c.id}/${stkHookKey(c.id)}`, description: "Rent" });
    await withPaymentsDb((sql) => sql`select public.stk_record(${opts.orgId}, ${opts.tenancyId}, ${c.id}, ${amount * 100}, ${phone.slice(-3)}, ${r.checkoutRequestId}, ${r.merchantRequestId}, ${opts.by}, 'pending', null)`);
    return { ok: true, message: `Check your phone (***${phone.slice(-3)}): enter your M-Pesa PIN to pay KSh ${amount.toLocaleString("en-KE")}.` };
  } catch (e) {
    const msg = e instanceof DarajaError ? e.message : "Couldn’t reach M-Pesa. Please try again in a minute.";
    await withPaymentsDb((sql) => sql`select public.stk_record(${opts.orgId}, ${opts.tenancyId}, ${c.id}, ${amount * 100}, ${phone.slice(-3)}, null, null, ${opts.by}, 'failed', ${msg})`).catch(() => {});
    return { ok: false, message: msg };
  }
}

/** Prompts nobody answered within 90 seconds: ask Safaricom for the outcome (the callback may have been lost). */
export async function checkPendingStk() {
  const pending = await withPaymentsDb((sql) => sql`select s.checkout_request_id, s.org_id from public.stk_requests s
    where s.status = 'pending' and s.checkout_request_id is not null and s.created_at < now() - interval '90 seconds' and s.created_at > now() - interval '1 day' limit 20`);
  let done = 0;
  for (const p of pending) {
    const c = await credsFor(p.org_id);
    if (!c) continue;
    const q = await stkQuery(c.creds, p.checkout_request_id);
    if (q.code == null) continue;
    // A success here has no receipt number; the C2B confirmation (or callback) records the payment itself.
    if (q.code !== 0) { await withPaymentsDb((sql) => sql`select public.stk_result(${p.checkout_request_id}, ${q.code}, ${q.desc}, null, 0, null, null, null, null)`); done++; }
  }
  return { checked: pending.length, closed: done };
}

export async function requestRatiba(opts: { orgId: string; tenancyId: string; unitCode: string; phone: string; amountCents: number; start: string; tenantName: string }) {
  const phone = msisdn12(opts.phone);
  if (!phone) return { ok: false, message: "Enter a Safaricom number like 0712 345 678." };
  const c = await credsFor(opts.orgId);
  if (!c || process.env.RATIBA_ENABLED !== "1") return { ok: false, message: "Auto-pay through Rentife isn’t switched on yet. You can set up Ratiba yourself in the M-PESA app: Ratiba › Create a standing order, using the Paybill and account below." };
  const end = `${Number(opts.start.slice(0, 4)) + 1}${opts.start.slice(4)}`;
  try {
    const r = await ratibaCreate(c.creds, { amount: Math.round(opts.amountCents / 100), phone, account: opts.unitCode, start: opts.start, end,
      callbackUrl: `${siteUrl()}/api/hooks/stk/${c.id}/${stkHookKey(c.id)}`, name: `Rent ${opts.unitCode}` });
    await withPaymentsDb((sql) => sql`select public.ratiba_record(${opts.orgId}, ${opts.tenancyId}, ${opts.amountCents}, ${opts.start}::date, ${r.ref}, 'requested', null)`);
    return { ok: true, message: "Check your phone and approve the standing order with your M-Pesa PIN." };
  } catch (e) {
    return { ok: false, message: e instanceof DarajaError ? e.message : "Couldn’t reach M-Pesa. Please try again in a minute." };
  }
}
