"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { appContext } from "@/lib/app/context";
import { siteUrl } from "@/lib/app/safe-next";
import { paystackEnabled, startCardPayment } from "@/lib/paystack";
import type { ActionResult } from "@/components/app/ActionForm";

export async function payByCard(f: FormData) {
  const { supabase, user, role } = await appContext();
  if (role !== "owner" && role !== "accountant") redirect("/app");
  if (!paystackEnabled()) redirect("/app/subscription?err=Card%20payments%20aren%E2%80%99t%20switched%20on%20yet.");
  const { data: inv } = await supabase.from("rentife_invoices").select("id, number, amount, status").eq("id", String(f.get("invoice_id"))).maybeSingle();
  if (!inv || inv.status !== "open") redirect("/app/subscription");
  const url = await startCardPayment({ email: user.email!, amountCents: inv.amount, invoiceId: inv.id, invoiceNumber: inv.number, callbackUrl: `${siteUrl()}/app/subscription?paid=1` });
  redirect(url);
}

export async function setSupportAccess(_: ActionResult, f: FormData): Promise<ActionResult> {
  const { supabase, org, role } = await appContext();
  if (role !== "owner") return { error: "Only the owner can do this." };
  const hours = Number(f.get("hours") ?? 0);
  const until = hours > 0 ? new Date(Date.now() + Math.min(hours, 72) * 3600e3).toISOString() : null;
  const { error } = await supabase.from("organisations").update({ support_access_until: until }).eq("id", org.id);
  if (error) return { error: "That didn’t work." };
  revalidatePath("/app/subscription");
  return { ok: true, message: until ? `Rentife support can view your account until ${new Date(until).toLocaleString("en-GB", { timeZone: "Africa/Nairobi" })}.` : "Support access turned off." };
}
