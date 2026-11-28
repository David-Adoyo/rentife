import { timingSafeEqual } from "node:crypto";
import { deliveryKey } from "@/lib/messaging/delivery";
import { withJobsDb } from "@/lib/db/short";

export const dynamic = "force-dynamic";

/** Africa's Talking delivery reports. Set the callback URL in the AT dashboard to /api/hooks/sms/<key> (see docs). */
const MAP: Record<string, string> = { Success: "delivered", Sent: "sent", Buffered: "sent", Submitted: "sent", Rejected: "failed", Failed: "failed" };

export async function POST(req: Request, { params }: { params: Promise<{ secret: string }> }) {
  const { secret } = await params;
  const want = Buffer.from(deliveryKey()), got = Buffer.from(secret);
  if (!process.env.JOBS_SECRET || want.length !== got.length || !timingSafeEqual(want, got)) return new Response("Not found", { status: 404 });
  const f = new URLSearchParams(await req.text());
  const id = f.get("id"), status = MAP[f.get("status") ?? ""] ?? null;
  if (id && status) await withJobsDb((sql) => sql`select public.outbox_delivery(${id}, ${status}, ${f.get("failureReason") || null})`);
  return new Response("OK");
}
