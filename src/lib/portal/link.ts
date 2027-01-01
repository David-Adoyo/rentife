import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { siteUrl } from "@/lib/app/safe-next";

/**
 * Personal tenant portal links (masterplan §10.1): /p/<token>, 32 characters so an SMS stays within 160.
 * token = base64url(tenant uuid, 16 bytes → 22 chars) + 10-char HMAC of it with PORTAL_SECRET and the tenant's
 * link version (bumping the version revokes old links). Forged links are rejected without a database lookup.
 */
const secret = () => { const s = process.env.PORTAL_SECRET; if (!s) throw new Error("PORTAL_SECRET is not set"); return s; };
const mac = (id22: string, version: number) => createHmac("sha256", secret()).update(`${id22}:${version}`).digest("base64url").slice(0, 10);
const toId22 = (uuid: string) => Buffer.from(uuid.replace(/-/g, ""), "hex").toString("base64url");
const fromId22 = (id22: string) => { const h = Buffer.from(id22, "base64url").toString("hex"); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`; };

export function portalToken(tenantId: string, version = 1) { const id = toId22(tenantId); return `${id}${mac(id, version)}`; }
export const portalLink = (tenantId: string, version = 1) => `${siteUrl().replace(/^https?:\/\//, "")}/p/${portalToken(tenantId, version)}`;

/** Returns the tenant id if the token is genuine for the tenant's current link version, else null. */
export async function verifyPortalToken(token: string, versionOf: (tenantId: string) => Promise<number | null>): Promise<string | null> {
  const m = token.match(/^([A-Za-z0-9_-]{22})([A-Za-z0-9_-]{10})$/);
  if (!m) return null;
  const id = fromId22(m[1]);
  const v = await versionOf(id);
  if (v == null) return null;
  const want = Buffer.from(mac(m[1], v)), got = Buffer.from(m[2]);
  return want.length === got.length && timingSafeEqual(want, got) ? id : null;
}

/** The "stop these emails" link in each tenant email: works without signing in, and can only change that one setting. */
const offMac = (id22: string) => createHmac("sha256", secret()).update(`email-off:${id22}`).digest("base64url").slice(0, 16);
export const emailOffUrl = (tenantId: string) => { const id = toId22(tenantId); return `${siteUrl()}/p/email/${id}${offMac(id)}`; };
export function verifyEmailOff(token: string): string | null {
  const m = token.match(/^([A-Za-z0-9_-]{22})([A-Za-z0-9_-]{16})$/);
  if (!m) return null;
  const want = Buffer.from(offMac(m[1])), got = Buffer.from(m[2]);
  return want.length === got.length && timingSafeEqual(want, got) ? fromId22(m[1]) : null;
}
