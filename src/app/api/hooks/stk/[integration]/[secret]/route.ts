import { after } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { withPaymentsDb } from "@/lib/payments/db";
import { msisdnFromMpesa } from "@/lib/payments/phone";
import { stkHookKey } from "@/lib/payments/stk";
import { transTime } from "@/lib/payments/daraja";
import { sendDue } from "@/lib/messaging/sender";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Safaricom's STK Push (and Ratiba) results. Stored raw, then the payment is applied to the tenancy that was asked. */
export async function POST(req: Request, { params }: { params: Promise<{ integration: string; secret: string }> }) {
  const { integration, secret } = await params;
  const want = Buffer.from(stkHookKey(integration)), got = Buffer.from(secret);
  const ok = /^[0-9a-f-]{36}$/.test(integration) && want.length === got.length && timingSafeEqual(want, got);
  let payload: Record<string, unknown> = {};
  try { payload = await req.json(); } catch { /* ignore */ }
  await withPaymentsDb(async (sql) => {
    const [integ] = ok ? await sql`select id, org_id from public.payment_integrations where id = ${integration}` : [];
    const [raw] = await sql`select public.record_raw_event(${integ?.org_id ?? null}, ${integ?.id ?? null}, 'stk_callback', ${sql.json(payload as never)}, '{}'::jsonb, ${req.headers.get("x-forwarded-for")}, ${!!integ}) as id`;
    if (!integ) return;
    const cb = (payload.Body as { stkCallback?: Record<string, unknown> } | undefined)?.stkCallback;
    if (!cb?.CheckoutRequestID) return;
    const items = Object.fromEntries((((cb.CallbackMetadata as { Item?: { Name: string; Value?: unknown }[] })?.Item) ?? []).map((i) => [i.Name, i.Value]));
    const ph = msisdnFromMpesa(items.PhoneNumber);
    await sql`select public.stk_result(${String(cb.CheckoutRequestID)}, ${Number(cb.ResultCode)}, ${String(cb.ResultDesc ?? "")},
      ${items.MpesaReceiptNumber ? String(items.MpesaReceiptNumber) : null}, ${Math.round(Number(items.Amount ?? 0) * 100)},
      ${items.TransactionDate ? transTime(items.TransactionDate) : null}, ${ph.msisdn_hash}, ${ph.msisdn_last3}, ${raw.id})`;
  });
  after(() => sendDue(20).then(() => {}).catch(() => {})); // the receipt SMS
  return Response.json({ ResultCode: 0, ResultDesc: "Accepted" });
}
