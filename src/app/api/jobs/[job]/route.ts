import { timingSafeEqual } from "node:crypto";
import { sendDue } from "@/lib/messaging/sender";
import { runReminders } from "@/lib/jobs/reminders";
import { runOwnerStatements, runTaxReminders } from "@/lib/jobs/owners-tax";
import { runSubscriptions } from "@/lib/jobs/subscriptions";
import { drainQueue } from "@/lib/payments/process";
import { checkPendingStk } from "@/lib/payments/stk";
import { sendPushes } from "@/lib/jobs/push";
import { withJobsDb } from "@/lib/db/short";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const safeEqual = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

/**
 * Scheduled jobs, called by Supabase pg_cron through pg_net (Vercel Hobby only runs daily crons):
 *   tick  — every 2 minutes: send due messages, match any waiting payments
 *   daily — 09:00 Nairobi: queue today's reminders, plan checks, landlord alerts
 */
export async function GET(req: Request, { params }: { params: Promise<{ job: string }> }) {
  const secret = process.env.JOBS_SECRET;
  if (!secret || !safeEqual(req.headers.get("x-cron-secret") ?? "", secret)) return new Response("Unauthorised", { status: 401 });
  const { job } = await params;
  const asOf = new URL(req.url).searchParams.get("as_of") ?? undefined;
  const result: Record<string, unknown> = { job };
  if (job === "daily") {
    result.reminders = await runReminders(asOf);
    result.statements = await runOwnerStatements(asOf).catch((e) => String(e));
    result.tax = await runTaxReminders(asOf).catch((e) => String(e));
    result.subscriptions = await runSubscriptions(asOf).catch((e) => String(e));
    result.sent = await sendDue(300);
  }
  else if (job === "tick") {
    result.payments = await drainQueue(100).catch((e) => String(e));
    result.stk = await checkPendingStk().catch((e) => String(e));
    result.push = await sendPushes(100).catch((e) => String(e));
    // Only with delivery reports connected: without them nothing would ever count as delivered.
    if (process.env.WA_APP_SECRET) result.undelivered = await withJobsDb(async (sql) => (await sql`select public.outbox_whatsapp_stale(6) n`)[0].n).catch((e) => String(e));
    result.sent = await sendDue(200);
  }
  else return new Response("Not found", { status: 404 });
  // Heartbeat for the status page and uptime monitor (skipped for simulated dates used in tests).
  if (!asOf) await withJobsDb((sql) => sql`select public.job_heartbeat(${job}, ${sql.json(JSON.parse(JSON.stringify(result)) as never)})`).catch(() => {});
  console.info("[jobs]", JSON.stringify(result));
  return Response.json(result);
}
