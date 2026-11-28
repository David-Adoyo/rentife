import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { withJobsDb } from "@/lib/db/short";

/** Tenant portal session: a signed cookie {tenant, link version, expiry}. Revoked when the link version changes. */
export const PORTAL_COOKIE = "rentife_tp";
const DAYS = 30;
const sign = (s: string) => createHmac("sha256", process.env.PORTAL_SECRET ?? "").update(`session:${s}`).digest("base64url");

export function sessionValue(tenantId: string, version: number) {
  const body = Buffer.from(JSON.stringify({ t: tenantId, v: version, e: Date.now() + DAYS * 864e5 })).toString("base64url");
  return `${body}.${sign(body)}`;
}
export const cookieOptions = { httpOnly: true, secure: true, sameSite: "lax" as const, path: "/", maxAge: DAYS * 86400 };

/** The signed-in tenant's id, or null. */
export async function portalTenantId(): Promise<string | null> {
  const raw = (await cookies()).get(PORTAL_COOKIE)?.value;
  if (!raw || !process.env.PORTAL_SECRET) return null;
  const [body, mac] = raw.split(".");
  if (!body || !mac) return null;
  const want = Buffer.from(sign(body)), got = Buffer.from(mac);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  let s: { t: string; v: number; e: number };
  try { s = JSON.parse(Buffer.from(body, "base64url").toString()); } catch { return null; }
  if (!s.t || s.e < Date.now()) return null;
  const [row] = await withJobsDb((sql) => sql`select portal_link_version v from public.tenants where id = ${s.t} and archived_at is null`);
  return row && Number(row.v) === s.v ? s.t : null;
}
