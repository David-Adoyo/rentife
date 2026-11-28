import { health } from "@/lib/health";

export const dynamic = "force-dynamic";

/** For uptime monitors (e.g. Better Stack): 200 when nothing is down, 503 otherwise. No private data. */
export async function GET() {
  const h = await health();
  return Response.json(h, { status: h.ok ? 200 : 503, headers: { "cache-control": "no-store" } });
}
