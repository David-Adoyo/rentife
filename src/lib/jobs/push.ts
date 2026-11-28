import "server-only";
import { withJobsDb } from "@/lib/db/short";

const EXPO_PUSH = "https://exp.host/--/api/v2/push/send";

type Ticket = { status: "ok" | "error"; message?: string; details?: { error?: string } };

/**
 * Send queued push notifications (new payments) through Expo's push service. Demo organisations are recorded as
 * "simulated" and never leave Rentife. EXPO_ACCESS_TOKEN is optional (needed only if push security is turned on
 * in the Expo account).
 */
export async function sendPushes(limit = 100) {
  return withJobsDb(async (sql) => {
    const rows = await sql`select * from public.claim_push(${limit})`;
    const out = { claimed: rows.length, sent: 0, simulated: 0, no_device: 0, failed: 0 };
    for (const r of rows) {
      const tokens: string[] = r.tokens ?? [];
      if (r.is_demo) { await sql`select public.push_result(${r.id}, 'simulated', null, null)`; out.simulated++; continue; }
      if (!tokens.length) { await sql`select public.push_result(${r.id}, 'no_device', null, null)`; out.no_device++; continue; }
      try {
        const res = await fetch(EXPO_PUSH, {
          method: "POST",
          headers: { "content-type": "application/json", accept: "application/json",
            ...(process.env.EXPO_ACCESS_TOKEN ? { authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` } : {}) },
          body: JSON.stringify(tokens.map((to) => ({ to, title: r.title, body: r.body, data: r.data, sound: "default", channelId: "payments", priority: "high" }))),
          signal: AbortSignal.timeout(10_000),
        });
        const json = (await res.json().catch(() => ({}))) as { data?: Ticket[]; errors?: { message: string }[] };
        const tickets = json.data ?? [];
        const dead = tokens.filter((_, i) => tickets[i]?.details?.error === "DeviceNotRegistered");
        const ok = res.ok && tickets.some((t) => t.status === "ok");
        const err = ok ? null : (json.errors?.[0]?.message ?? tickets.find((t) => t.status === "error")?.message ?? `HTTP ${res.status}`).slice(0, 300);
        await sql`select public.push_result(${r.id}, ${ok ? "sent" : "failed"}, ${err}, ${dead.length ? dead : null})`;
        ok ? out.sent++ : out.failed++;
      } catch (e) {
        await sql`select public.push_result(${r.id}, 'failed', ${String(e).slice(0, 300)}, null)`;
        out.failed++;
      }
    }
    return out;
  });
}
