import { createClient } from "@supabase/supabase-js";
import { supabaseServer } from "@/lib/supabase/server";
import { meterAiEnabled, readMeter } from "@/lib/ai/meter";
import { CORS, mobileContext, MobileError, preflight } from "@/lib/mobile/context";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * One meter reading from a meter round (works with the offline queue: the page retries until this answers).
 * multipart: unit_id, meter_type, period, reading (optional if a photo can be read), photo (optional).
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

  let photoPath: string | null = null, extracted: number | null = null, confidence: number | null = null, note = "";
  const photo = f.get("photo");
  if (photo instanceof File && photo.size) {
    const mt = photo.type as "image/jpeg" | "image/png" | "image/webp";
    if (!["image/jpeg", "image/png", "image/webp"].includes(mt) || photo.size > 8_000_000) return Response.json({ error: "Use a JPEG, PNG or WebP photo under 8 MB." }, { status: 400 });
    const buf = Buffer.from(await photo.arrayBuffer());
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
    photoPath = `${unit.org_id}/${period}/${unitId}-${type}-${Date.now()}.${mt.split("/")[1]}`;
    const { error } = await admin.storage.from("meter-photos").upload(photoPath, buf, { contentType: mt });
    if (error) return Response.json({ error: "The photo didn’t upload. Try again." }, { status: 502 });
    if (meterAiEnabled()) {
      const { data: allowed, error: quotaError } = await supabase.rpc("use_ai_quota", { p_org: unit.org_id, p_feature: "meter_photo", p_daily_limit: 500 });
      if (quotaError) { console.error("meter photo quota", quotaError.message); note = "Photo reading unavailable; type the reading."; }
      else if (!allowed) note = "Today's photo-reading limit is used up; type the reading.";
      if (allowed && !quotaError) {
        try { const r = await readMeter(buf, mt, type as "water" | "electricity"); extracted = r.value; confidence = r.confidence; note = r.note; }
        catch (e) { console.error("meter photo read failed", e instanceof Error ? `${e.name}: ${e.message}`.slice(0, 500) : e); note = "Photo reading unavailable; type the reading."; }
      }
    }
  }
  const typed = String(f.get("reading") ?? "").replace(/[,\s]/g, "");
  const reading = typed ? Number(typed) : extracted;
  if (reading == null || !Number.isFinite(reading)) {
    return Response.json({ needsReading: true, photoPath, extracted, confidence, note: note || "Type the reading shown on the meter." }, { status: 200 });
  }
  const { data, error } = await supabase.rpc("save_reading", { p_unit: unitId, p_type: type, p_period: period, p_reading: reading,
    p_photo: photoPath ?? (String(f.get("photo_path") ?? "") || null), p_extracted: extracted, p_confidence: confidence });
  if (error) return Response.json({ error: /not allowed/i.test(error.message) ? "You don’t have permission to do that." : error.message }, { status: 400 });
  return Response.json({ ok: true, reading, extracted, confidence, note, ...(data as object) });
}
