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

/* ── STK Push (Lipa na M-Pesa Online) and M-PESA Ratiba ─────────────────────────────────── */
export type StkCreds = DarajaCreds & { passkey: string };
const stamp = () => {
  const k = new Date(Date.now() + 3 * 3600e3).toISOString(); // Nairobi wall clock
  return k.slice(0, 19).replace(/[-T:]/g, "");
};
const password = (c: StkCreds, ts: string) => Buffer.from(`${c.shortcode}${c.passkey}${ts}`).toString("base64");

/** Ask the tenant's phone to approve a payment. Returns Safaricom's CheckoutRequestID. */
export async function stkPush(c: StkCreds, opts: { amount: number; phone: string; account: string; callbackUrl: string; description?: string }) {
  const t = await token(c), ts = stamp();
  const till = c.provider === "mpesa_till";
  const body = await call(`${base(c.environment)}/mpesa/stkpush/v1/processrequest`, {
    method: "POST", headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
    body: JSON.stringify({ BusinessShortCode: c.shortcode, Password: password(c, ts), Timestamp: ts, TransactionType: till ? "CustomerBuyGoodsOnline" : "CustomerPayBillOnline",
      Amount: Math.round(opts.amount), PartyA: opts.phone, PartyB: c.shortcode, PhoneNumber: opts.phone, CallBackURL: opts.callbackUrl,
      AccountReference: opts.account.slice(0, 12), TransactionDesc: (opts.description ?? "Rent").slice(0, 13) }),
  });
  if (String(body.ResponseCode) !== "0") throw new DarajaError(`Safaricom said: ${body.ResponseDescription ?? body.errorMessage ?? "request not accepted"}`);
  return { checkoutRequestId: String(body.CheckoutRequestID), merchantRequestId: String(body.MerchantRequestID ?? "") };
}

export async function stkQuery(c: StkCreds, checkoutRequestId: string): Promise<{ code: number | null; desc: string }> {
  const t = await token(c), ts = stamp();
  try {
    const body = await call(`${base(c.environment)}/mpesa/stkpushquery/v1/query`, {
      method: "POST", headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
      body: JSON.stringify({ BusinessShortCode: c.shortcode, Password: password(c, ts), Timestamp: ts, CheckoutRequestID: checkoutRequestId }),
    });
    return { code: body.ResultCode == null ? null : Number(body.ResultCode), desc: String(body.ResultDesc ?? "") };
  } catch (e) {
    // "The transaction is being processed" comes back as an error while the tenant hasn't answered yet.
    return { code: null, desc: e instanceof Error ? e.message : "" };
  }
}

/** M-PESA Ratiba standing order (needs the Ratiba API enabled on the Daraja app). Monthly, PIN-approved by the tenant. */
export async function ratibaCreate(c: DarajaCreds, opts: { amount: number; phone: string; account: string; start: string; end: string; callbackUrl: string; name: string }) {
  const t = await token(c);
  const body = await call(`${base(c.environment)}/standingorder/v1/createStandingOrderExternal`, {
    method: "POST", headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
    body: JSON.stringify({ StandingOrderName: opts.name.slice(0, 40), StartDate: opts.start.replace(/-/g, ""), EndDate: opts.end.replace(/-/g, ""),
      BusinessShortCode: c.shortcode, TransactionType: c.provider === "mpesa_till" ? "Standing Order Customer Pay Merchant" : "Standing Order Customer Pay Bill",
      ReceiverPartyIdentifierType: c.provider === "mpesa_till" ? "2" : "4", Amount: String(Math.round(opts.amount)), PartyA: opts.phone,
      CallBackURL: opts.callbackUrl, AccountReference: opts.account.slice(0, 12), TransactionDesc: "Rent", Frequency: "4" }),
  });
  const code = String((body.ResponseHeader as Record<string, unknown> | undefined)?.responseCode ?? body.ResponseCode ?? "");
  if (code && code !== "200" && code !== "0") throw new DarajaError(`Safaricom said: ${(body.ResponseHeader as Record<string, unknown> | undefined)?.responseDescription ?? body.ResponseDescription ?? "not accepted"}`);
  return { ref: String((body.ResponseBody as Record<string, unknown> | undefined)?.responseDescription ?? body.MerchantRequestID ?? "") };
}
