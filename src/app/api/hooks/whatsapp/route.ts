import { verifyMeta } from "@/lib/messaging/signatures";
import { withJobsDb } from "@/lib/db/short";

export const dynamic = "force-dynamic";

/** WhatsApp delivery reports. A message WhatsApp couldn't deliver goes on to email. Off until WA_APP_SECRET and WA_VERIFY_TOKEN are set. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, want = process.env.WA_VERIFY_TOKEN;
  if (!want || q.get("hub.mode") !== "subscribe" || q.get("hub.verify_token") !== want) return new Response("Forbidden", { status: 403 });
  return new Response(q.get("hub.challenge") ?? "", { headers: { "Content-Type": "text/plain" } });
}

type Status = { id?: string; status?: string; errors?: { title?: string }[] };
export async function POST(req: Request) {
  const secret = process.env.WA_APP_SECRET, body = await req.text();
  if (!secret) return new Response("Not configured", { status: 503 });
  if (!verifyMeta(secret, req.headers.get("x-hub-signature-256"), body)) return new Response("Bad signature", { status: 401 });
  const e = JSON.parse(body) as { entry?: { changes?: { value?: { statuses?: Status[] } }[] }[] };
  const statuses = (e.entry ?? []).flatMap((x) => x.changes ?? []).flatMap((c) => c.value?.statuses ?? []);
  if (statuses.length) await withJobsDb(async (sql) => {
    for (const s of statuses) {
      if (!s.id) continue;
      if (s.status === "delivered" || s.status === "read") await sql`select public.outbox_delivery(${s.id}, 'delivered', null)`;
      else if (s.status === "failed") await sql`select public.outbox_fallback(${s.id}, ${`WhatsApp: ${s.errors?.[0]?.title ?? "not delivered"}`.slice(0, 200)})`;
    }
  });
  return new Response("OK");
}
