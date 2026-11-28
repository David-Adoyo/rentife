import { supabaseServer } from "@/lib/supabase/server";
import { statementPdf } from "@/lib/owners/pdf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return new Response("Sign in first", { status: 401 });
  const s = await statementPdf(supabase, id);
  if (!s) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(s.pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="owner-statement-${s.data.period}.pdf"`, "Cache-Control": "no-store" } });
}
