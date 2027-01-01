import { verifyResend } from "@/lib/messaging/signatures";
import { withJobsDb } from "@/lib/db/short";

export const dynamic = "force-dynamic";

/** Delivery reports from Resend. Off until RESEND_WEBHOOK_SECRET is set (see RUNBOOK, "Tenant messages"). */
const EVENT: Record<string, "delivered" | "failed" | "complained"> = { "email.delivered": "delivered", "email.bounced": "failed", "email.failed": "failed", "email.suppressed": "failed", "email.complained": "complained" };

export async function POST(req: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET, body = await req.text();
  if (!secret) return new Response("Not configured", { status: 503 });
  if (!verifyResend(secret, { id: req.headers.get("svix-id"), ts: req.headers.get("svix-timestamp"), sig: req.headers.get("svix-signature") }, body)) return new Response("Bad signature", { status: 401 });
  const e = JSON.parse(body) as { type?: string; data?: { email_id?: string } };
  const event = EVENT[e.type ?? ""], id = e.data?.email_id;
  const why = e.type === "email.bounced" ? "The email bounced: check the address" : event === "failed" ? "The email could not be delivered" : null;
  if (event && id) await withJobsDb((sql) => sql`select public.outbox_email_event(${id}, ${event}, ${why})`);
  return new Response("OK");
}
