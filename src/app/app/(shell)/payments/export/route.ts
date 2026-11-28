import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const cell = (v: unknown) => { const s = String(v ?? ""); return /^[=+\-@]/.test(s) ? `'${s}` : /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

/** CSV of the payments this person may see (RLS), newest first. */
export async function GET() {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return new Response("Sign in first", { status: 401 });
  const { data: rows } = await supabase.from("payments")
    .select("provider_ref, paid_at, amount, payer_name, msisdn_last3, bill_ref, channel, match_status, match_confidence, tenancies(units(unit_code)), receipts(number)")
    .order("paid_at", { ascending: false }).limit(10000);
  const head = ["Transaction", "Paid at (Nairobi)", "Amount (KSh)", "Payer", "Phone", "Account typed", "Channel", "Status", "Confidence", "Unit", "Receipts"];
  const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", dateStyle: "short", timeStyle: "medium" });
  const body = (rows ?? []).map((r) => [r.provider_ref, fmt.format(new Date(r.paid_at)), (r.amount / 100).toFixed(2), r.payer_name, r.msisdn_last3 ? `***${r.msisdn_last3}` : "",
    r.bill_ref, r.channel, r.match_status, r.match_confidence ?? "", (r.tenancies as unknown as { units: { unit_code: string } } | null)?.units?.unit_code ?? "",
    ((r.receipts as unknown as { number: string }[]) ?? []).map((x) => x.number).join(" ")].map(cell).join(","));
  return new Response([head.join(","), ...body].join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="rentife-payments.csv"`, "Cache-Control": "no-store" },
  });
}
