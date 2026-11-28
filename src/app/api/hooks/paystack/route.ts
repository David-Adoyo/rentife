import { createHmac, timingSafeEqual } from "node:crypto";
import { withJobsDb } from "@/lib/db/short";

export const dynamic = "force-dynamic";

/** Paystack webhook: verifies the HMAC-SHA512 signature, then marks the Rentife invoice paid. */
export async function POST(req: Request) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  const body = await req.text();
  if (!secret) return new Response("Not configured", { status: 503 });
  const sig = Buffer.from(req.headers.get("x-paystack-signature") ?? ""), want = Buffer.from(createHmac("sha512", secret).update(body).digest("hex"));
  if (sig.length !== want.length || !timingSafeEqual(sig, want)) return new Response("Bad signature", { status: 401 });
  const e = JSON.parse(body);
  if (e.event === "charge.success" && e.data?.status === "success" && e.data?.currency === "KES") {
    const id = e.data?.metadata?.invoice_id;
    if (typeof id === "string" && /^[0-9a-f-]{36}$/.test(id)) {
      await withJobsDb(async (sql) => {
        const [inv] = await sql`select amount from public.rentife_invoices where id = ${id}`;
        if (inv && Number(e.data.amount) >= Number(inv.amount)) await sql`select public.rentife_invoice_paid(${id}, 'card', ${String(e.data.reference)})`;
      });
    }
  }
  return new Response("OK");
}
