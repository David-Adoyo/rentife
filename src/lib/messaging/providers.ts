import "server-only";

/**
 * Message providers (masterplan §5.1): WhatsApp Cloud API, Resend for email, Africa's Talking for SMS.
 * Rentife's own accounts send for every organisation. Without keys a provider reports "not configured"
 * and the message is recorded as no_provider (never pretended to be sent).
 */
export type SendResult = { ok: boolean; status: "sent" | "failed" | "not_configured"; id?: string; costCents?: number; error?: string; /** Worth trying again shortly (busy or unreachable), rather than refused. */ retry?: boolean };

export const smsConfigured = () => !!(process.env.AT_USERNAME && process.env.AT_API_KEY);
export const emailConfigured = () => !!process.env.RESEND_API_KEY;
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
    return { ok: false, status: "failed", retry: true, error: e instanceof Error ? e.message : "network error" };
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
        template: { name: `rentife_${template}_${lang}`, language: { code: lang === "sw" ? "sw" : "en" }, components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) },
          // Meta's authentication templates carry the code in a "copy code" button too.
          ...(template === "otp" ? [{ type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: params[0] }] }] : [])] } }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, status: "failed", retry: res.status === 429 || res.status >= 500, error: j?.error?.message ?? `HTTP ${res.status}` };
    return { ok: true, status: "sent", id: j?.messages?.[0]?.id };
  } catch (e) {
    return { ok: false, status: "failed", retry: true, error: e instanceof Error ? e.message : "network error" };
  }
}

/** @param key same key = same email: if a run is cut short after sending, the retry doesn't send it twice. */
export async function sendEmail(m: { from: string; to: string; subject: string; html: string; text: string; headers?: Record<string, string>; attachments?: { filename: string; content: string }[] }, key: string): Promise<SendResult> {
  if (!emailConfigured()) return { ok: false, status: "not_configured" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST", signal: AbortSignal.timeout(15000),
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify(m),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, status: "failed", retry: res.status === 429 || res.status >= 500, error: `Email: ${j?.message ?? `HTTP ${res.status}`}`.slice(0, 200) };
    return { ok: true, status: "sent", id: j?.id, costCents: 0 };
  } catch (e) {
    return { ok: false, status: "failed", retry: true, error: `Email: ${e instanceof Error ? e.message : "network error"}` };
  }
}
