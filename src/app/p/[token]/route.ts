import { NextResponse } from "next/server";
import { withJobsDb } from "@/lib/db/short";
import { verifyPortalToken } from "@/lib/portal/link";
import { PORTAL_COOKIE, cookieOptions, sessionValue } from "@/lib/portal/session";

export const dynamic = "force-dynamic";

/** Personal link from an SMS: /p/<token> → signed session cookie → portal. */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const versionOf = async (id: string) => {
    const [r] = await withJobsDb((sql) => sql`select portal_link_version v from public.tenants where id = ${id} and archived_at is null`);
    return r ? Number(r.v) : null;
  };
  const id = await verifyPortalToken(token, versionOf).catch(() => null);
  const url = new URL(id ? "/p" : "/p/login?err=That%20link%20has%20expired.%20Sign%20in%20with%20your%20phone%20number.", req.url);
  const res = NextResponse.redirect(url);
  if (id) res.cookies.set(PORTAL_COOKIE, sessionValue(id, (await versionOf(id)) ?? 1), cookieOptions);
  return res;
}
