import { supabaseServer } from "@/lib/supabase/server";
import { CORS, mobileContext, MobileError, preflight } from "@/lib/mobile/context";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * One meter reading from a meter round (works with the offline queue: the page retries until this answers).
 * multipart: unit_id, meter_type, period, reading (typed by the caretaker).
 */
export const OPTIONS = preflight;

export async function POST(req: Request) {
  const res = await handle(req);
  // Token callers (the mobile app) may be cross-origin; cookie callers are same-origin and get no CORS headers.
  if (req.headers.get("x-rentife-token")) for (const [k, v] of Object.entries(CORS)) res.headers.set(k, v);
  return res;
}

async function handle(req: Request): Promise<Response> {
  // The web meter round signs in with cookies; the mobile app sends its access token (same RLS either way).
  let supabase;
  if (req.headers.get("x-rentife-token") || req.headers.get("authorization")) {
    try { supabase = (await mobileContext(req)).supabase; }
    catch (e) { return Response.json({ error: e instanceof MobileError ? e.message : "Sign in again.", code: e instanceof MobileError ? e.code : "signin" }, { status: e instanceof MobileError ? e.status : 401 }); }
  } else {
    supabase = await supabaseServer();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return Response.json({ error: "Sign in again." }, { status: 401 });
  }
  const f = await req.formData();
  const unitId = String(f.get("unit_id") ?? ""), type = String(f.get("meter_type") ?? ""), period = String(f.get("period") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(unitId) || !["water", "electricity"].includes(type) || !/^\d{4}-\d{2}$/.test(period)) return Response.json({ error: "Bad request" }, { status: 400 });
  // unit_board: the view caretakers can read (it hides rent); RLS decides whether this person may see the unit
  const { data: unit } = await supabase.from("unit_board").select("id, org_id").eq("id", unitId).maybeSingle();
  if (!unit) return Response.json({ error: "Unit not found" }, { status: 404 });

  const typed = String(f.get("reading") ?? "").replace(/[,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(typed)) return Response.json({ error: "Type the reading as a number, like 12345 or 12345.5" }, { status: 400 });
  const reading = Number(typed);
  const { data, error } = await supabase.rpc("save_reading", { p_unit: unitId, p_type: type, p_period: period, p_reading: reading,
    p_photo: null, p_extracted: null, p_confidence: null });
  if (error) return Response.json({ error: /not allowed/i.test(error.message) ? "You don’t have permission to do that." : error.message }, { status: 400 });
  return Response.json({ ok: true, reading, ...(data as object) });
}
