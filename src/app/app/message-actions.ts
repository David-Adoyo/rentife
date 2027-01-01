"use server";

import { revalidatePath } from "next/cache";
import { appContext } from "@/lib/app/context";
import { toCents } from "@/lib/money";
import { blockedWord } from "@/core/reminders";
import { sendDue } from "@/lib/messaging/sender";
import type { ActionResult } from "@/components/app/ActionForm";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const plain = (m: string) => (/not allowed|permission|row-level/i.test(m) ? "You don’t have permission to do that." : m.length < 200 ? m : "That didn’t work. Please try again.");
const sendSoon = () => sendDue(50).catch(() => ({})); // the 2-minute job would also pick these up

export async function saveReminderSettings(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, org, can, role } = await appContext();
  if (!can.edit) return { error: "Only owners and managers can change reminders." };
  const offsets = f.getAll("offset").map(Number).filter((n) => [-3, 0, 3, 7, 14, 30].includes(n)).sort((a, b) => a - b);
  if (!offsets.some((o) => o <= 7)) return { error: "Choose at least one reminder for tenants." };
  const tone = str(f, "tone");
  const { data: rule } = await supabase.from("reminder_rules").select("id").eq("org_id", org.id).is("property_id", null).maybeSingle();
  const row = { offsets, tone, active: f.get("active") === "on" };
  const { error } = rule ? await supabase.from("reminder_rules").update(row).eq("id", rule.id) : await supabase.from("reminder_rules").insert({ org_id: org.id, ...row });
  if (error) return { error: plain(error.message) };
  if (role === "owner" && /^\d{2}:\d{2}$/.test(str(f, "quiet_start")) && /^\d{2}:\d{2}$/.test(str(f, "quiet_end"))) {
    const { error: e2 } = await supabase.from("organisations").update({ quiet_start: str(f, "quiet_start"), quiet_end: str(f, "quiet_end") }).eq("id", org.id);
    if (e2) return { error: plain(e2.message) };
  }
  revalidatePath("/app/messages");
  return { ok: true, message: "Saved. Tomorrow’s 9am run uses the new schedule." };
}

export async function sendReminderNow(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase } = await appContext();
  const { error } = await supabase.rpc("send_reminder_now", { p_tenancy: str(f, "tenancy_id") });
  if (error) return { error: plain(error.message) };
  await sendSoon();
  revalidatePath("/app", "layout");
  return { ok: true, message: "Reminder prepared. It goes out now, or when quiet hours end. Messages shows whether it reached the tenant." };
}

export async function createNotice(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, org, can } = await appContext();
  if (!can.edit) return { error: "Only owners and managers can send notices." };
  const title = str(f, "title"), en = str(f, "body_en"), sw = str(f, "body_sw");
  if (title.length < 2 || en.length < 2) return { error: "Add a title and the message." };
  if (en.length > 300 || sw.length > 300) return { error: "Keep the message under 300 characters ." };
  const bad = blockedWord(`${title} ${en} ${sw}`);
  if (bad) return { error: `Please rephrase without “${bad}”. Rentife keeps messages respectful (no threats).` };
  const target = str(f, "target"); // "all" | "p:<id>"
  const when = str(f, "when") ? new Date(`${str(f, "when")}:00+03:00`).toISOString() : null;
  const { data, error } = await supabase.rpc("create_notice", {
    p_org: org.id, p_property: target.startsWith("p:") ? target.slice(2) : null, p_units: null, p_title: title, p_body_en: en, p_body_sw: sw, p_when: when,
  });
  if (error) return { error: plain(error.message) };
  if (!when) await sendSoon();
  revalidatePath("/app/messages");
  return { ok: true, message: `${when ? "Scheduled" : "Sending"} to ${data} tenants. Messages respect quiet hours.` };
}

export async function createPlan(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase } = await appContext();
  const rows: { due_date: string; amount: number }[] = [];
  try {
    for (let i = 0; i < 6; i++) {
      const d = str(f, `date_${i}`), a = str(f, `amount_${i}`);
      if (d && a) rows.push({ due_date: d, amount: toCents(a) });
    }
  } catch { return { error: "Enter each amount as a number." }; }
  if (rows.length < 2) return { error: "A plan needs at least two instalments." };
  const { error } = await supabase.rpc("create_payment_plan", { p_tenancy: str(f, "tenancy_id"), p_instalments: rows, p_note: str(f, "note") });
  if (error) return { error: error.code === "23505" ? "This tenant already has an open plan." : plain(error.message) };
  await sendSoon();
  revalidatePath("/app", "layout");
  return { ok: true, message: "Plan sent to the tenant to accept. Standard reminders pause once it is active." };
}

export async function setPlan(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase } = await appContext();
  const { error } = await supabase.rpc("set_plan_status", { p_plan: str(f, "plan_id"), p_status: str(f, "status") });
  if (error) return { error: plain(error.message) };
  revalidatePath("/app", "layout");
  return { ok: true, message: str(f, "status") === "active" ? "Plan active: standard reminders are paused." : "Plan cancelled: standard reminders resume." };
}

export async function sendPortalLinks(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, org, can } = await appContext();
  if (!can.edit) return { error: "Only owners and managers can send portal links." };
  const { data, error } = await supabase.rpc("send_portal_links", { p_org: org.id, p_tenant: str(f, "tenant_id") || null });
  if (error) return { error: plain(error.message) };
  await sendSoon();
  revalidatePath("/app", "layout");
  return { ok: true, message: data ? `Prepared for ${data} tenant${data === 1 ? "" : "s"}: their unit code, how to pay and their personal link. Messages shows who it reached.` : "Already prepared today: see Messages." };
}
