import "server-only";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import type { Role } from "@/lib/app/context";

/**
 * The mobile app's equivalent of appContext(): the Supabase access token arrives in `x-rentife-token`
 * (or `Authorization: Bearer`), and every query runs as that user, so RLS decides what they see and change.
 * The organisation comes from `x-rentife-org` (one of the user's memberships).
 */
export type MobileCtx = {
  supabase: SupabaseClient; user: User; token: string;
  org: { id: string; name: string }; orgs: { id: string; name: string; role: Role }[]; role: Role;
  can: { edit: boolean; seeMoney: boolean; owner: boolean };
};

export class MobileError extends Error { constructor(public status: number, message: string, public code?: string) { super(message); } }

const claims = (token: string): Record<string, unknown> => {
  try { return JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8")); } catch { return {}; }
};

export async function mobileContext(req: Request): Promise<MobileCtx> {
  const token = req.headers.get("x-rentife-token") ?? req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!token || token.split(".").length !== 3) throw new MobileError(401, "Please sign in again.", "signin");
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: auth, error } = await supabase.auth.getUser(token);
  if (error || !auth.user) throw new MobileError(401, "Please sign in again.", "signin");
  const { data: memberships } = await supabase.from("memberships").select("org_id, role, two_factor_required").eq("user_id", auth.user.id);
  if (!memberships?.length) throw new MobileError(403, "Your account isn’t part of a Rentife organisation yet. Finish setting up on rentife.co.ke first.", "no_org");
  // Same rule as the web app: two-step sign-in must be completed in the app before any data is shown.
  if (memberships.some((m) => m.two_factor_required) && claims(token).aal !== "aal2") throw new MobileError(403, "Enter the code from your authenticator app.", "mfa");
  const { data: orgRows } = await supabase.from("organisations").select("id, name").in("id", memberships.map((m) => m.org_id));
  const orgs = (orgRows ?? []).map((o) => ({ id: o.id as string, name: o.name as string, role: memberships.find((m) => m.org_id === o.id)!.role as Role }));
  const wanted = req.headers.get("x-rentife-org");
  const org = orgs.find((o) => o.id === wanted) ?? orgs[0];
  if (!org) throw new MobileError(403, "Organisation not found.", "no_org");
  const role = org.role;
  return { supabase, user: auth.user, token, org: { id: org.id, name: org.name }, orgs, role,
    can: { edit: role === "owner" || role === "manager", seeMoney: role !== "caretaker", owner: role === "owner" } };
}

/** Token auth (no cookies), so any origin may call it: the native app has none, the web preview of the app does. */
export const CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, DELETE, OPTIONS",
  "access-control-allow-headers": "x-rentife-token, x-rentife-org, x-rentife-device, content-type, authorization", "access-control-max-age": "86400" };
export const preflight = () => new Response(null, { status: 204, headers: CORS });

/** Wrap a handler: JSON out, plain-English errors, no caching. */
export function mobileRoute(fn: (ctx: MobileCtx, req: Request, params: Record<string, string | string[]>) => Promise<unknown>) {
  return async (req: Request, { params }: { params: Promise<Record<string, string | string[]>> }) => {
    try {
      const ctx = await mobileContext(req);
      const out = await fn(ctx, req, await params);
      return Response.json(out ?? { ok: true }, { headers: { "cache-control": "no-store", ...CORS } });
    } catch (e) {
      if (e instanceof MobileError) return Response.json({ error: e.message, code: e.code }, { status: e.status, headers: { "cache-control": "no-store", ...CORS } });
      console.error("[mobile]", e);
      return Response.json({ error: "Something went wrong. Please try again." }, { status: 500, headers: CORS });
    }
  };
}

export const plain = (m: string) => (/not allowed|permission|row-level/i.test(m) ? "You don’t have permission to do that." : m.length < 200 ? m : "That didn’t work. Please try again.");
export const today = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10); // Africa/Nairobi (UTC+3, no DST)
