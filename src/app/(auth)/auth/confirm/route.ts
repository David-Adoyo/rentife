import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { supabaseServer } from "@/lib/supabase/server";
import { DEVICE_COOKIE, describeAgent, noteSignIn } from "@/lib/security/devices";

/** Lands here from confirmation, sign-in-link and invite emails. */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const rawNext = url.searchParams.get("next") ?? "/app";
  const next = /^\/(app|invite|reset-password|auth\/mfa)(\/|\?|$)/.test(rawNext) ? rawNext : "/app";
  const supabase = await supabaseServer();
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash && type
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
      : { error: new Error("missing code") };
  const dest = error ? "/login?error=link" : next.startsWith("/auth/mfa") ? next : `/auth/mfa?next=${encodeURIComponent(next)}`;
  const res = NextResponse.redirect(new URL(dest, url.origin));
  if (!error) {
    let id = req.cookies.get(DEVICE_COOKIE)?.value;
    if (!id || !/^[0-9a-f-]{36}$/.test(id)) { id = randomUUID(); res.cookies.set(DEVICE_COOKIE, id, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 400 }); }
    const { data } = await supabase.auth.getUser();
    await noteSignIn(supabase, data.user?.email, id, describeAgent(req.headers.get("user-agent")));
  }
  return res;
}
