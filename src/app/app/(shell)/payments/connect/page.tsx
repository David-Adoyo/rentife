import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { appContext } from "@/lib/app/context";
import { ActionForm } from "@/components/app/ActionForm";
import { Card, Field, input } from "@/components/app/ui";
import { registerUrls, saveDaraja, sendTestPayment, testConnection } from "../../../payment-actions";

export const metadata: Metadata = { title: "M-Pesa connection" };
const when = (d: string | null) => (d ? new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", dateStyle: "medium", timeStyle: "short" }).format(new Date(d)) : "never");

export default async function Connect() {
  const { supabase, org, role, can } = await appContext();
  if (!can.seeMoney || role === "passive_owner") redirect("/app");
  const owner = role === "owner";
  const [{ data: i }, { data: units }] = await Promise.all([
    supabase.from("payment_integrations").select("provider, shortcode, environment, status, last_verified_at, c2b_registered_at, last_error, hook_hint, consumer_key_id").eq("org_id", org.id).maybeSingle(),
    supabase.from("unit_board").select("unit_code, status").eq("org_id", org.id).eq("status", "occupied").order("unit_code").limit(200),
  ]);
  const step = !i ? 1 : i.status === "registered" ? 4 : i.status === "connected" ? 3 : 2;
  const steps = ["Save your Daraja keys", "Test the connection", "Register payment notifications", "Payments arrive by themselves"];

  return (
    <div className="space-y-8">
      <div>
        <Link href="/app/payments" className="text-sm text-ink-600 hover:text-plum-800">‹ Payments</Link>
        <h1 className="mt-2 text-3xl font-medium tracking-tight sm:text-4xl">M-Pesa connection</h1>
        <p className="mt-2 max-w-3xl text-ink-600">Tenants keep paying into <b>your own</b> Paybill or Till: Rentife never holds rent. Connecting lets Safaricom tell Rentife about each payment within seconds, so it can match it and send the receipt.</p>
      </div>

      <ol className="grid gap-3 sm:grid-cols-4">
        {steps.map((s, n) => (
          <li key={s} className={`rounded-2xl p-4 text-sm ${n + 1 < step ? "bg-paid/10 text-paid" : n + 1 === step ? "bg-plum-900 text-white" : "bg-white text-ink-600 shadow-soft"}`}>
            <span className="text-xs font-bold uppercase tracking-wide">Step {n + 1}</span><br /><span className="font-medium">{s}</span>
          </li>
        ))}
      </ol>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="min-w-0 space-y-6">
          {i && (
            <Card>
              <h2 className="text-lg font-medium">Status</h2>
              <dl className="mt-3 grid grid-cols-[11rem_1fr] gap-y-1.5 text-sm">
                <dt className="text-ink-600">{i.provider === "mpesa_till" ? "Till number" : "Paybill number"}</dt><dd className="num font-medium">{i.shortcode}</dd>
                <dt className="text-ink-600">Mode</dt><dd>{i.environment === "sandbox" ? "Sandbox (testing, no real money)" : "Live"}</dd>
                <dt className="text-ink-600">Keys</dt><dd>{i.consumer_key_id ? "•••• saved, encrypted" : "not saved"}</dd>
                <dt className="text-ink-600">Last verified</dt><dd>{when(i.last_verified_at)}</dd>
                <dt className="text-ink-600">Notifications</dt><dd>{i.c2b_registered_at ? `Registered ${when(i.c2b_registered_at)} (link ending ${i.hook_hint})` : "not registered yet"}</dd>
              </dl>
              {i.status === "error" && i.last_error && <p role="alert" className="mt-3 rounded-xl bg-overdue/10 px-4 py-3 text-sm text-overdue">{i.last_error}</p>}
              {owner && (
                <div className="mt-5 flex flex-wrap gap-3 border-t border-line pt-5">
                  <ActionForm action={testConnection} submit="Test connection" submitClass="btn btn-outline">{null}</ActionForm>
                  {(i.status === "connected" || i.status === "registered") && <ActionForm action={registerUrls} submit={i.c2b_registered_at ? "Register again" : "Register payment notifications"} submitClass="btn btn-primary">{null}</ActionForm>}
                </div>
              )}
            </Card>
          )}

          {owner && i?.environment === "sandbox" && i.status === "registered" && (
            <Card>
              <h2 className="text-lg font-medium">Send a test payment</h2>
              <p className="mt-1 text-sm text-ink-600">Sandbox only. Safaricom pretends a customer paid; it should appear in the payment feed, matched and receipted, within seconds.</p>
              <div className="mt-4">
                <ActionForm action={sendTestPayment} submit="Send test payment" resetOnSuccess={false}>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Account number" htmlFor="bill_ref" hint="Type a unit code, or something messy to test matching.">
                      <input id="bill_ref" name="bill_ref" list="codes" defaultValue={units?.[0]?.unit_code ?? ""} className={input} />
                      <datalist id="codes">{(units ?? []).map((u) => <option key={u.unit_code} value={u.unit_code} />)}</datalist>
                    </Field>
                    <Field label="Amount (KSh)" htmlFor="amount"><input id="amount" name="amount" inputMode="numeric" defaultValue="100" className={input} /></Field>
                  </div>
                </ActionForm>
              </div>
            </Card>
          )}

          {owner ? (
            <Card>
              <h2 className="text-lg font-medium">{i ? "Change Daraja details" : "Connect your Paybill or Till"}</h2>
              <p className="mt-1 text-sm text-ink-600">From your app on developer.safaricom.co.ke (production keys come from Safaricom once your Go-Live is approved). Keys are stored encrypted and never shown again.{i ? " Leave a key blank to keep the saved one." : ""}</p>
              <div className="mt-4">
                <ActionForm action={saveDaraja} submit={i ? "Save changes" : "Save and continue"} resetOnSuccess>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Type" htmlFor="provider"><select id="provider" name="provider" defaultValue={i?.provider ?? "mpesa_paybill"} className={input}><option value="mpesa_paybill">Paybill</option><option value="mpesa_till">Till (Buy Goods)</option></select></Field>
                    <Field label="Paybill or Till number" htmlFor="shortcode"><input id="shortcode" name="shortcode" inputMode="numeric" defaultValue={i?.shortcode ?? ""} required className={input} /></Field>
                    <Field label="Mode" htmlFor="environment" hint="Use sandbox to try it with Safaricom’s test numbers first.">
                      <select id="environment" name="environment" defaultValue={i?.environment ?? "production"} className={input}><option value="production">Live</option><option value="sandbox">Sandbox (testing)</option></select>
                    </Field>
                    <div />
                    <Field label="Consumer key" htmlFor="consumer_key"><input id="consumer_key" name="consumer_key" autoComplete="off" required={!i} className={input} /></Field>
                    <Field label="Consumer secret" htmlFor="consumer_secret"><input id="consumer_secret" name="consumer_secret" type="password" autoComplete="new-password" required={!i} className={input} /></Field>
                    <Field label="Passkey (optional)" htmlFor="passkey" hint="Needed later for “Pay now” prompts."><input id="passkey" name="passkey" type="password" autoComplete="new-password" className={input} /></Field>
                  </div>
                </ActionForm>
              </div>
            </Card>
          ) : <Card><p className="text-ink-600">Only the owner can connect or change M-Pesa.</p></Card>}
        </div>

        <Card className="h-fit">
          <h2 className="text-lg font-medium">No Daraja access yet?</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-ink-600">
            <li>Sign up at developer.safaricom.co.ke and create an app (choose the M-Pesa APIs).</li>
            <li>Try it in sandbox mode here using that app’s keys and Safaricom’s test shortcode.</li>
            <li>Apply for Go-Live with your own Paybill or Till; Safaricom sends production keys.</li>
            <li>Meanwhile, <Link href="/app/payments/import" className="font-medium text-plum-800 underline">import your M-PESA statement</Link>: Rentife matches it the same way.</li>
          </ol>
        </Card>
      </div>
    </div>
  );
}
