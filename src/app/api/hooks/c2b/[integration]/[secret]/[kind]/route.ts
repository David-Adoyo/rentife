import { after } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { withPaymentsDb } from "@/lib/payments/db";
import { sendPushes } from "@/lib/jobs/push";
import { drainQueue } from "@/lib/payments/process";
import { sendDue } from "@/lib/messaging/sender";
import { msisdnFromMpesa } from "@/lib/payments/phone";
import { transTime } from "@/lib/payments/daraja";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Safaricom C2B callbacks (masterplan §7.2). One URL per organisation with a high-entropy secret segment:
 *   /api/hooks/c2b/<integration id>/<secret>/confirm   and   …/validate
 * Validation always accepts (never reject rent). Confirmation stores the raw event, records the payment
 * (duplicates ignored by TransID), answers 200 at once and matches the payment straight after.
 * (Daraja refuses callback URLs containing words such as "mpesa", hence "hooks/c2b".)
 */
const ACCEPT = { ResultCode: 0, ResultDesc: "Accepted" };
const ok = () => Response.json(ACCEPT);
const sameHash = (a: string | null, b: string) => !!a && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
/** Optional allow-list of Safaricom's callback IPs ({{SAFARICOM_CALLBACK_IPS}}, comma-separated). Unset = not enforced. */
const allowedIps = () => (process.env.SAFARICOM_CALLBACK_IPS ?? "").split(",").map((x) => x.trim()).filter(Boolean);

export async function POST(req: Request, { params }: { params: Promise<{ integration: string; secret: string; kind: string }> }) {
  const { integration, secret, kind } = await params;
  if (!/^[0-9a-f-]{36}$/.test(integration) || !["confirm", "validate"].includes(kind)) return new Response("Not found", { status: 404 });
  let payload: Record<string, unknown>;
  try { payload = await req.json(); } catch { return ok(); }
  const stored = await withPaymentsDb(async (sql) => {
    const [integ] = await sql`select id, org_id, shortcode, hook_hash, pending_hook_hash from public.payment_integrations where id = ${integration}`;
    const hash = createHash("sha256").update(secret).digest("hex");
    const secretOk = !!integ && (sameHash(integ.hook_hash, hash) || sameHash(integ.pending_hook_hash, hash));
    const headers = Object.fromEntries(["user-agent", "x-forwarded-for", "x-real-ip", "content-type"].map((h) => [h, req.headers.get(h)]));
    const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || null;
    const ips = allowedIps();
    const ipOk = !ips.length || (!!ip && ips.includes(ip));
    // Payload check: when Safaricom names the shortcode, it must be this organisation's Paybill/Till.
    const sc = payload.BusinessShortCode == null ? null : String(payload.BusinessShortCode).trim();
    const shortcodeOk = !sc || !integ?.shortcode || sc === String(integ.shortcode);

    const [raw] = await sql`select public.record_raw_event(${integ?.org_id ?? null}, ${integ?.id ?? null},
      ${kind === "confirm" ? "c2b_confirmation" : "c2b_validation"}, ${sql.json(payload as never)}, ${sql.json(headers as never)}, ${ip}, ${secretOk && ipOk && shortcodeOk}) as id`;
    if (kind === "validate" || !secretOk || !ipOk || !shortcodeOk) return false; // never reject rent; unknown callers get nothing more

    const ref = String(payload.TransID ?? "").trim();
    const amount = Math.round(Number(payload.TransAmount) * 100);
    if (!/^[A-Za-z0-9]{4,40}$/.test(ref) || !(amount > 0)) return false;
    const name = [payload.FirstName, payload.MiddleName, payload.LastName].filter((x) => typeof x === "string" && x.trim()).join(" ");
    await sql`select public.ingest_payment(${integ.org_id}, ${integ.id}, ${raw.id}, ${sql.json({
      provider_ref: ref, amount, ...msisdnFromMpesa(payload.MSISDN), payer_name: name, bill_ref: String(payload.BillRefNumber ?? ""),
      paid_at: transTime(payload.TransTime), channel: "c2b",
    } as never)}) as id`;
    return true;
  });
  if (!stored) return ok();
  after(async () => { await drainQueue(50); await sendDue(20).catch(() => {}); await sendPushes(20).catch(() => {}); }); // match, then send the SMS receipt at once
  return ok();
}

export const GET = () => new Response("Rentife payment notifications", { status: 200 });
