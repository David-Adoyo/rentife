"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { appContext } from "@/lib/app/context";
import { toCents } from "@/lib/money";
import { isImage, upload } from "@/lib/storage";
import { sendDue } from "@/lib/messaging/sender";
import type { ActionResult } from "@/components/app/ActionForm";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const plain = (m: string) => (/not allowed|permission|row-level/i.test(m) ? "You don’t have permission to do that." : m.length < 220 ? m : "That didn’t work. Please try again.");
const notify = () => sendDue(50).catch(() => ({}));

/* ── Utilities ─────────────────────────────────────────────────────────────────────────── */
export async function setTariff(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, org, can } = await appContext();
  if (!can.edit) return { error: "Only owners and managers set tariffs." };
  let rate: number, fixed: number;
  try { rate = toCents(str(f, "rate")); fixed = str(f, "fixed") ? toCents(str(f, "fixed")) : 0; } catch { return { error: "Enter amounts in shillings, e.g. 150." }; }
  const { error } = await supabase.from("tariffs").insert({ org_id: org.id, property_id: str(f, "property_id"), meter_type: str(f, "meter_type"),
    rate_per_unit: rate, fixed_fee: fixed, spike_pct: Number(str(f, "spike") || 50) });
  if (error) return { error: error.code === "23505" ? "There’s already a tariff starting today for this meter type." : plain(error.message) };
  revalidatePath("/app/utilities");
  return { ok: true, message: "Tariff saved. It applies to readings confirmed from today." };
}

export async function confirmReading(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase } = await appContext();
  const override = str(f, "consumption");
  const { data, error } = await supabase.rpc("confirm_reading", { p_reading: str(f, "reading_id"), p_split: null, p_consumption_override: override ? Number(override) : null });
  if (error) return { error: plain(error.message) };
  await notify();
  revalidatePath("/app/utilities");
  const r = data as { billed: number; baseline?: boolean };
  return { ok: true, message: r.baseline ? "Saved as the starting reading (not billed)." : r.billed ? `Billed KSh ${(r.billed / 100).toLocaleString("en-KE")}. The tenant gets an SMS with the photo link.` : "Confirmed (nothing to bill)." };
}

export async function confirmAllClean(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, org } = await appContext();
  const { data: rows } = await supabase.from("meter_readings").select("id").eq("org_id", org.id).eq("period", str(f, "period")).eq("status", "draft");
  let ok = 0, failed = 0;
  for (const r of rows ?? []) { const { error } = await supabase.rpc("confirm_reading", { p_reading: r.id, p_split: null, p_consumption_override: null }); error ? failed++ : ok++; }
  await notify();
  revalidatePath("/app/utilities");
  return { ok: true, message: `Confirmed ${ok} reading${ok === 1 ? "" : "s"}${failed ? `; ${failed} need attention (see the message on each)` : ""}.` };
}

export async function rejectReading(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase } = await appContext();
  const { error } = await supabase.rpc("reject_reading", { p_reading: str(f, "reading_id"), p_reason: str(f, "reason") || "Re-read needed" });
  if (error) return { error: plain(error.message) };
  revalidatePath("/app/utilities");
  return { ok: true, message: "Rejected. The caretaker can read that meter again." };
}

/* ── Maintenance ───────────────────────────────────────────────────────────────────────── */
export async function createTicket(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, org } = await appContext();
  const photos: string[] = [];
  const photo = f.get("photo");
  if (isImage(photo)) photos.push(await upload("ticket-photos", `${org.id}/staff/${Date.now()}.${photo.type.split("/")[1]}`, photo));
  const { data, error } = await supabase.rpc("create_ticket", { p_unit: str(f, "unit_id"), p_title: str(f, "title"), p_text: str(f, "text"), p_photos: photos, p_priority: str(f, "priority") || "normal" });
  if (error) return { error: plain(error.message) };
  revalidatePath("/app/maintenance");
  return { ok: true, message: `Ticket #${data} created.` };
}

export async function updateTicket(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, org } = await appContext();
  let cost: number | null = null;
  try { cost = str(f, "cost") ? toCents(str(f, "cost")) : null; } catch { return { error: "Enter the cost in shillings." }; }
  let after: string | null = null;
  const photo = f.get("after_photo");
  if (isImage(photo)) after = await upload("ticket-photos", `${org.id}/after/${Date.now()}.${photo.type.split("/")[1]}`, photo);
  const assigned = str(f, "assign");
  const { error } = await supabase.rpc("update_ticket", { p_ticket: str(f, "ticket_id"), p_status: str(f, "status") || null,
    p_assigned: assigned.startsWith("u:") ? assigned.slice(2) : null, p_vendor: assigned.startsWith("v:") ? assigned.slice(2) : null,
    p_cost: cost, p_note: str(f, "note"), p_after_photo: after });
  if (error) return { error: plain(error.message) };
  await notify();
  revalidatePath("/app/maintenance", "layout");
  return { ok: true, message: "Updated. The tenant is told when the status changes." };
}

export async function addVendor(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, org, can } = await appContext();
  if (!can.edit) return { error: "Only owners and managers add vendors." };
  const { error } = await supabase.from("vendors").insert({ org_id: org.id, name: str(f, "name"), phone: str(f, "phone") || null, trade: str(f, "trade") });
  if (error) return { error: plain(error.message) };
  revalidatePath("/app/maintenance", "layout");
  return { ok: true, message: "Vendor added." };
}

/* ── Inspections and deposits ──────────────────────────────────────────────────────────── */
export async function startInspection(f: FormData) {
  const { supabase } = await appContext();
  const { data, error } = await supabase.rpc("save_inspection", { p_inspection: null, p_tenancy: str(f, "tenancy_id"), p_kind: str(f, "kind"), p_template: str(f, "template") || "1br", p_items: null, p_complete: false, p_date: str(f, "date") || null });
  if (error) throw new Error(plain(error.message));
  redirect(`/app/inspections/${data}`);
}

export async function saveInspection(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, org } = await appContext();
  const keys = f.getAll("key").map(String);
  const items = [];
  for (const k of keys) {
    const photos = f.getAll(`photos_${k}`).map(String).filter(Boolean);
    const file = f.get(`photo_${k}`);
    if (isImage(file)) photos.push(await upload("inspection-photos", `${org.id}/${str(f, "inspection_id")}/${k}-${Date.now()}.${file.type.split("/")[1]}`, file));
    items.push({ key: k, room: str(f, `room_${k}`), item: str(f, `item_${k}`), condition: str(f, `cond_${k}`) || "good", note: str(f, `note_${k}`), photos });
  }
  const complete = f.get("complete") === "1";
  const { error } = await supabase.rpc("save_inspection", { p_inspection: str(f, "inspection_id"), p_tenancy: str(f, "tenancy_id"), p_kind: null, p_template: null, p_items: items, p_complete: complete, p_date: null });
  if (error) return { error: plain(error.message) };
  if (complete) await notify();
  revalidatePath(`/app/inspections/${str(f, "inspection_id")}`);
  return { ok: true, message: complete ? "Inspection completed. The tenant is asked to acknowledge the report." : "Saved." };
}

export async function depositEntry(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase } = await appContext();
  let amount: number;
  try { amount = toCents(str(f, "amount")); } catch { return { error: "Enter the amount in shillings." }; }
  const [inspection, item] = str(f, "item").split("|");
  const { error } = await supabase.rpc("deposit_entry", { p_tenancy: str(f, "tenancy_id"), p_kind: str(f, "kind"), p_amount: amount, p_reason: str(f, "reason"),
    p_inspection: inspection || null, p_item: item || null, p_ref: str(f, "reference") || null });
  if (error) return { error: plain(error.message) };
  revalidatePath("/app", "layout");
  return { ok: true, message: { held: "Deposit recorded as held.", deduction: "Deduction recorded.", refunded: "Refund recorded." }[str(f, "kind")] ?? "Saved." };
}

/* ── Listings ──────────────────────────────────────────────────────────────────────────── */
export async function publishListing(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, org } = await appContext();
  let rent: number;
  try { rent = toCents(str(f, "rent")); } catch { return { error: "Enter the rent in shillings." }; }
  const title = str(f, "title");
  if (!/^(\+?254|0)[17]\d{8}$/.test(str(f, "phone").replace(/\s/g, ""))) return { error: "Add a contact phone (e.g. 0712 345 678) so people can reach you about the unit." };
  const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60)}-${Math.random().toString(36).slice(2, 6)}`;
  const { error } = await supabase.from("listings").insert({ org_id: org.id, unit_id: str(f, "unit_id"), slug, title, description: str(f, "description"), rent,
    amenities: str(f, "amenities").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 12), contact_phone: str(f, "phone").replace(/\s/g, "") });
  if (error) return { error: plain(error.message) };
  revalidatePath("/app/listings");
  return { ok: true, message: `Published at rentife.co.ke/l/${slug}` };
}

export async function unpublishListing(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase } = await appContext();
  const { error } = await supabase.from("listings").update({ published: false, updated_at: new Date().toISOString() }).eq("id", str(f, "id"));
  if (error) return { error: plain(error.message) };
  revalidatePath("/app/listings");
  return { ok: true, message: "Taken down." };
}
