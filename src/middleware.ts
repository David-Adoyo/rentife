import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Keeps the Supabase session fresh on app and auth pages, and signs people out of the landlord app after
 * IDLE_HOURS without any activity (masterplan §13: session timeouts). Marketing pages are untouched.
 */
const IDLE_HOURS = 12;
const SEEN = "rentife_seen";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  const inApp = request.nextUrl.pathname.startsWith("/app");
  if (!data.user && inApp) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(request.nextUrl.pathname)}`;
    return NextResponse.redirect(url);
  }
  if (data.user && inApp) {
    const now = Math.floor(Date.now() / 1000);
    const seen = Number(request.cookies.get(SEEN)?.value ?? 0);
    if (seen && now - seen > IDLE_HOURS * 3600) {
      await supabase.auth.signOut();
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = `?reason=idle&next=${encodeURIComponent(request.nextUrl.pathname)}`;
      const out = NextResponse.redirect(url);
      response.cookies.getAll().forEach((c) => out.cookies.set(c)); // carry the cleared session cookies
      out.cookies.delete(SEEN);
      return out;
    }
    if (now - seen > 300) response.cookies.set(SEEN, String(now), { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
  }
  // Referral link (rentife.co.ke/signup?ref=CODE): remember the code for 30 days until the organisation is created.
  const ref = request.nextUrl.searchParams.get("ref")?.toUpperCase();
  if (request.nextUrl.pathname === "/signup" && ref && /^[A-Z0-9]{8}$/.test(ref)) {
    response.cookies.set("rentife_ref", ref, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
  }
  return response;
}

export const config = { matcher: ["/app/:path*", "/login", "/signup", "/forgot-password", "/reset-password", "/auth/:path*", "/invite/:path*"] };
