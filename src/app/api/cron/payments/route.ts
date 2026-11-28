import { timingSafeEqual } from "node:crypto";
import { drainQueue } from "@/lib/payments/process";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const safeEqual = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

/** Safety net: matches any payment still waiting in the queue (normally matched within seconds of arriving). */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const bearer = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!secret || !(safeEqual(bearer, secret) || safeEqual(req.headers.get("x-cron-secret") ?? "", secret))) return new Response("Unauthorised", { status: 401 });
  const r = await drainQueue(500);
  console.info("[payments]", JSON.stringify(r));
  return Response.json(r);
}
