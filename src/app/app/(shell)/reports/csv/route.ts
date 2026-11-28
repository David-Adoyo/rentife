import { supabaseServer } from "@/lib/supabase/server";
import { reports, toCsv } from "@/lib/reports";
import { cookies } from "next/headers";
import { ORG_COOKIE } from "@/lib/app/context";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return new Response("Sign in first", { status: 401 });
  const { data: ms } = await supabase.from("memberships").select("org_id, role").eq("user_id", auth.user.id);
  const chosen = (await cookies()).get(ORG_COOKIE)?.value;
  const m = ms?.find((x) => x.org_id === chosen) ?? ms?.[0];
  if (!m || m.role === "caretaker") return new Response("Not allowed", { status: 403 });
  const key = new URL(req.url).searchParams.get("report");
  const r = (await reports(supabase, m.org_id)).find((x) => x.key === key);
  if (!r) return new Response("Not found", { status: 404 });
  return new Response(toCsv(r), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="rentife-${r.key}.csv"`, "Cache-Control": "no-store" } });
}
