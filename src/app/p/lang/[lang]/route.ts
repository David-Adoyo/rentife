import { NextResponse } from "next/server";
export async function GET(req: Request, { params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const back = new URL(req.headers.get("referer") ?? "/p", req.url);
  const res = NextResponse.redirect(new URL(back.pathname + back.search, req.url));
  if (lang === "en" || lang === "sw") res.cookies.set("rentife_tl", lang, { path: "/", maxAge: 365 * 86400, sameSite: "lax" });
  return res;
}
