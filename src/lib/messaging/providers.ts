import "server-only";

/**
 * Message providers (masterplan §5.1): Africa's Talking for SMS, WhatsApp Cloud API for WhatsApp.
 * Rentife's own accounts send for every organisation. Without keys a provider reports "not configured"
 * and the message is recorded as no_provider (never pretended to be sent).
 */
export type SendResult = { ok: boolean; status: "sent" | "failed" | "not_configured"; id?: string; costCents?: number; error?: string };

export const smsConfigured = () => !!(process.env.AT_USERNAME && process.env.AT_API_KEY);
export const whatsappConfigured = () => !!(process.env.WA_PHONE_NUMBER_ID && process.env.WA_TOKEN);

export async function sendSms(to: string, message: string): Promise<SendResult> {
  if (!smsConfigured()) return { ok: false, status: "not_configured" };
  const sandbox = process.env.AT_USERNAME === "sandbox";
  const body = new URLSearchParams({ username: process.env.AT_USERNAME!, to, message });
  if (process.env.AT_SENDER_ID) body.set("from", process.env.AT_SENDER_ID);
  try {
    const res = await fetch(`https://api.${sandbox ? "sandbox." : ""}africastalking.com/version1/messaging`, {
      method: "POST", body, signal: AbortSignal.timeout(15000),
      headers: { apiKey: process.env.AT_API_KEY!, Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
    });
    const j = await res.json().catch(() => ({}));
    const r = j?.SMSMessageData?.Recipients?.[0];
    if (!res.ok || !r) return { ok: false, status: "failed", error: j?.SMSMessageData?.Message ?? `HTTP ${res.status}` };
    const cost = Number(String(r.cost ?? "").replace(/[^0-9.]/g, ""));
    const ok = r.statusCode === 100 || r.statusCode === 101 || r.statusCode === 102 || /success|sent/i.test(r.status);
    return { ok, status: ok ? "sent" : "failed", id: r.messageId, costCents: Number.isFinite(cost) ? Math.round(cost * 100) : undefined, error: ok ? undefined : r.status };
  } catch (e) {
    return { ok: false, status: "failed", error: e instanceof Error ? e.message : "network error" };
  }
}

/** WhatsApp Utility templates must be approved by Meta under the name rentife_<key>_<lang>. */
export async function sendWhatsApp(to: string, template: string, lang: "en" | "sw", params: string[]): Promise<SendResult> {
  if (!whatsappConfigured()) return { ok: false, status: "not_configured" };
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${process.env.WA_PHONE_NUMBER_ID}/messages`, {
      method: "POST", signal: AbortSignal.timeout(15000),
      headers: { Authorization: `Bearer ${process.env.WA_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: to.replace(/^\+/, ""), type: "template",
        template: { name: `rentife_${template}_${lang}`, language: { code: lang === "sw" ? "sw" : "en" }, components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }] } }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, status: "failed", error: j?.error?.message ?? `HTTP ${res.status}` };
    return { ok: true, status: "sent", id: j?.messages?.[0]?.id };
  } catch (e) {
    return { ok: false, status: "failed", error: e instanceof Error ? e.message : "network error" };
  }
}
