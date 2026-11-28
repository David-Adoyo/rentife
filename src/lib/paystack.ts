import "server-only";
/** Paystack card payments for Rentife's own invoices (masterplan §5.1). Off unless PAYSTACK_SECRET_KEY is set. */
export const paystackEnabled = () => !!process.env.PAYSTACK_SECRET_KEY;
export async function startCardPayment(opts: { email: string; amountCents: number; invoiceId: string; invoiceNumber: string; callbackUrl: string }) {
  const res = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST", signal: AbortSignal.timeout(15000),
    headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email: opts.email, amount: opts.amountCents, currency: "KES", reference: `${opts.invoiceNumber}-${Date.now()}`,
      callback_url: opts.callbackUrl, metadata: { invoice_id: opts.invoiceId, invoice_number: opts.invoiceNumber } }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j?.data?.authorization_url) throw new Error(j?.message ?? "Paystack didn’t start the payment");
  return j.data.authorization_url as string;
}
