import "server-only";

/** Safaricom Daraja client (C2B). Each organisation brings its own app credentials (masterplan §4.3). */
export type DarajaCreds = { environment: "sandbox" | "production"; consumer_key: string; consumer_secret: string; shortcode: string; provider: string };
const base = (env: string) => (env === "sandbox" ? "https://sandbox.safaricom.co.ke" : "https://api.safaricom.co.ke");

export class DarajaError extends Error {}

async function call(url: string, init: RequestInit) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(20000), cache: "no-store" });
  const text = await res.text();
  let body: Record<string, unknown> = {};
  try { body = JSON.parse(text); } catch { /* Daraja sometimes answers with plain text */ }
  if (!res.ok) {
    const msg = (body.errorMessage ?? body.ResponseDescription ?? body.error_description ?? text.slice(0, 200)) as string;
    throw new DarajaError(`Safaricom said: ${msg || res.statusText} (HTTP ${res.status})`);
  }
  return body;
}

export async function token(c: DarajaCreds): Promise<string> {
  const auth = Buffer.from(`${c.consumer_key}:${c.consumer_secret}`).toString("base64");
  const body = await call(`${base(c.environment)}/oauth/v1/generate?grant_type=client_credentials`, { headers: { Authorization: `Basic ${auth}` } });
  if (typeof body.access_token !== "string") throw new DarajaError("Safaricom didn’t return an access token. Check the consumer key and secret.");
  return body.access_token;
}

/** Register confirmation and validation URLs. ResponseType "Completed": if our validation URL is down, Safaricom still completes the payment. */
export async function registerC2B(c: DarajaCreds, confirmationUrl: string, validationUrl: string) {
  const t = await token(c);
  return call(`${base(c.environment)}/mpesa/c2b/v2/registerurl`, {
    method: "POST", headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
    body: JSON.stringify({ ShortCode: c.shortcode, ResponseType: "Completed", ConfirmationURL: confirmationUrl, ValidationURL: validationUrl }),
  });
}

/** Sandbox only: ask Safaricom to simulate a customer paying (the callback then arrives at our webhook). */
export async function simulateC2B(c: DarajaCreds, amount: number, billRef: string, msisdn = "254708374149") {
  if (c.environment !== "sandbox") throw new DarajaError("Test payments only work in sandbox mode.");
  const t = await token(c);
  return call(`${base(c.environment)}/mpesa/c2b/v2/simulate`, {
    method: "POST", headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
    body: JSON.stringify({ ShortCode: c.shortcode, CommandID: c.provider === "mpesa_till" ? "CustomerBuyGoodsOnline" : "CustomerPayBillOnline",
      Amount: amount, Msisdn: msisdn, BillRefNumber: c.provider === "mpesa_till" ? "" : billRef }),
  });
}

/** "20261128143015" (Nairobi) → ISO timestamp. */
export function transTime(s: unknown): string {
  const m = String(s ?? "").match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/);
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}+03:00` : new Date().toISOString();
}
