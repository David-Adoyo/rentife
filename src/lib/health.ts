import "server-only";
import { withJobsDb } from "@/lib/db/short";
import { emailConfigured, smsConfigured, whatsappConfigured } from "@/lib/messaging/providers";

export type Component = { name: string; status: "operational" | "degraded" | "down"; detail: string };

/**
 * Platform health for /status and /api/health (masterplan §13–14). Aggregates only: nothing about any
 * organisation. Thresholds: the 2-minute job should have run in the last 10 minutes; a payment should not wait
 * more than 2 minutes to be matched (the budget is callback → receipt p95 < 30 s).
 */
export async function health(): Promise<{ ok: boolean; components: Component[]; checkedAt: string }> {
  const started = Date.now();
  let h: Record<string, number | null> | null = null;
  try { h = await withJobsDb(async (sql) => (await sql`select public.platform_health() as h`)[0].h); } catch { h = null; }
  const dbMs = Date.now() - started;
  const c: Component[] = [{ name: "Website and app", status: "operational", detail: "Serving pages" }];
  if (!h) {
    c.push({ name: "Database", status: "down", detail: "Not reachable" }, { name: "Payment processing", status: "down", detail: "Depends on the database" });
  } else {
    c.push({ name: "Database", status: dbMs > 3000 ? "degraded" : "operational", detail: dbMs > 3000 ? "Slow responses" : "Responding" });
    const waiting = Number(h.payments_waiting ?? 0), oldest = Number(h.oldest_waiting_s ?? 0);
    c.push({ name: "Payment processing", status: waiting && oldest > 600 ? "down" : waiting && oldest > 120 ? "degraded" : "operational",
      detail: waiting && oldest > 120 ? "Payments are being matched more slowly than usual. They are all recorded and will be receipted." : "Payments are matched and receipted within seconds" });
    const tick = h.tick_age_s;
    c.push({ name: "Reminders and scheduled jobs", status: tick == null || tick > 1800 ? "down" : tick > 600 ? "degraded" : "operational",
      detail: tick == null ? "No run recorded yet" : tick > 600 ? "Running late" : "Running every 2 minutes" });
    // Never report messages as sending when no provider is connected.
    const by = [whatsappConfigured() && "WhatsApp", emailConfigured() && "email", smsConfigured() && "SMS"].filter(Boolean).join(", ");
    if (!by) c.push({ name: "Messages", status: "degraded", detail: "Sending isn’t switched on yet. Receipts and balances are available in the app and tenant portal." });
    else c.push({ name: `Messages (${by})`, status: Number(h.messages_due ?? 0) > 50 ? "degraded" : "operational",
      detail: Number(h.messages_due ?? 0) > 50 ? "Some messages are delayed" : "Sending on time" });
  }
  return { ok: c.every((x) => x.status !== "down"), components: c, checkedAt: new Date().toISOString() };
}
