import { createElement } from "react";
import QRCode from "qrcode";
import { renderToBuffer } from "@react-pdf/renderer";
import { supabaseServer } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/app/safe-next";
import { ReceiptDocument, type ReceiptData } from "@/lib/pdf/receipt";
import { brandColor, logoUrl, onBrand } from "@/lib/branding";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return new Response("Sign in first", { status: 401 });
  // RLS: receipts are visible only to people who may see that tenancy's money.
  const { data: r } = await supabase.from("receipts").select("id, org_id, number, verify_code, amount, tenancy_id, payment_id, created_at, voided_at").eq("id", id).maybeSingle();
  if (!r) return new Response("Not found", { status: 404 });
  const [{ data: p }, { data: t }, { data: o }, { data: entry }] = await Promise.all([
    supabase.from("payments").select("provider_ref, paid_at, channel, payer_name").eq("id", r.payment_id).single(),
    supabase.from("tenancies").select("tenants(full_name), units(unit_code, properties(name, logo_path, brand_color))").eq("id", r.tenancy_id).single(),
    supabase.from("organisations").select("name, contact_phone").eq("id", r.org_id).single(),
    supabase.from("ledger_entries").select("id").eq("payment_id", r.payment_id).eq("tenancy_id", r.tenancy_id).eq("kind", "payment").single(),
  ]);
  if (!p || !t || !o || !entry) return new Response("Not found", { status: 404 });
  const [{ data: allocs }, { data: lines }] = await Promise.all([
    supabase.from("allocations").select("amount, charges(description, due_date)").eq("ledger_entry_id", entry.id),
    supabase.from("statement_lines").select("id, running_balance").eq("id", entry.id).limit(1),
  ]);
  const applied = (allocs ?? []).filter((a) => a.amount > 0).map((a) => ({ description: (a.charges as unknown as { description: string }).description, amount: a.amount }));
  const used = applied.reduce((s, a) => s + a.amount, 0);
  const unit = t.units as unknown as { unit_code: string; properties: { name: string; logo_path: string | null; brand_color: string | null } };
  const brand = brandColor(unit.properties.brand_color), brandText = onBrand(brand);
  const verifyUrl = `${siteUrl()}/r/${r.verify_code}`;
  const data: ReceiptData = {
    org: o.name, orgPhone: o.contact_phone, logoUrl: `${siteUrl()}/brand/${brandText === "#ffffff" ? "rentife-wordmark-white" : "rentife-wordmark"}.png`, brand, brandText, propertyLogo: logoUrl(unit.properties.logo_path), number: r.number, paidAt: p.paid_at, amount: r.amount,
    ref: p.provider_ref, channel: p.channel === "import" ? "M-Pesa (statement)" : p.channel === "c2b" || p.channel === "stk" ? "M-Pesa" : p.channel,
    tenant: (t.tenants as unknown as { full_name: string }).full_name, unitCode: unit.unit_code, property: unit.properties.name, payer: p.payer_name,
    applied, credit: Math.max(0, r.amount - used), balanceAfter: lines?.[0]?.running_balance ?? 0,
    qr: await QRCode.toDataURL(verifyUrl, { margin: 0, width: 240, color: { dark: "#4a2052", light: "#ffffff" } }), verifyUrl, voided: !!r.voided_at,
  };
  const pdf = await renderToBuffer(createElement(ReceiptDocument, data) as Parameters<typeof renderToBuffer>[0]);
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${r.number}.pdf"`, "Cache-Control": "no-store" } });
}
