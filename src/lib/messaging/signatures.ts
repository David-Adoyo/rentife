import { createHmac, timingSafeEqual } from "node:crypto";

const same = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);

/** Resend signs webhooks the Svix way: HMAC-SHA256 of "id.timestamp.body" with the whsec_ secret; reports older than 5 minutes are refused. */
export function verifyResend(secret: string, h: { id: string | null; ts: string | null; sig: string | null }, body: string, now = Date.now()): boolean {
  if (!h.id || !h.ts || !h.sig || !(Math.abs(now / 1000 - Number(h.ts)) < 300)) return false;
  const want = createHmac("sha256", Buffer.from(secret.replace(/^whsec_/, ""), "base64")).update(`${h.id}.${h.ts}.${body}`).digest();
  return h.sig.split(" ").some((s) => s.startsWith("v1,") && same(Buffer.from(s.slice(3), "base64"), want));
}
/** Meta signs webhooks with "sha256=" + HMAC-SHA256 of the body, using the app secret. */
export function verifyMeta(secret: string, sig: string | null, body: string): boolean {
  return !!sig?.startsWith("sha256=") && same(Buffer.from(sig.slice(7), "hex"), createHmac("sha256", secret).update(body).digest());
}
