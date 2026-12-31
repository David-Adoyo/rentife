import "server-only";
import { withJobsDb } from "@/lib/db/short";
import { addDays, dailyStep, type SubConfig } from "@/core/subscription";
import { buildIssue, isVersion, PRICING } from "@/core/pricing";
import { todayKE } from "@/core/billing";

/** Daily subscription step for every organisation (masterplan §7.16): invoices, status changes and dunning. */
export async function runSubscriptions(today = todayKE()) {
  return withJobsDb(async (sql) => {
    const settings = Object.fromEntries((await sql`select key, value from public.platform_settings`).map((r) => [r.key, r.value]));
    const cfg: SubConfig = { trialDays: Number(settings.trial_days ?? PRICING.trialDays), graceDays: Number(settings.grace_days ?? 14), dueDays: Number(settings.invoice_due_days ?? 7) };
    const vatRegistered = settings.vat_registered === true;
    const vatRate = Number(settings.vat_rate ?? PRICING.vatRate);
    const subs = await sql`select s.org_id, s.status, s.trial_ends_on::text trial_ends_on, s.last_invoiced_period, s.pricing_version, s.custom_unit_price, o.name, o.is_demo
      from public.subscriptions s join public.organisations o on o.id = s.org_id where o.archived_at is null`;
    const out = { checked: subs.length, invoices: 0, changes: 0, reminders: 0, pricingChanges: 0, needsQuote: 0 };
    for (const s of subs) {
      const inv = await sql`select number, amount, due_date::text, status from public.rentife_invoices where org_id = ${s.org_id} and status <> 'void'`;
      const step = dailyStep({ status: s.status, trialEndsOn: s.trial_ends_on ?? null, lastInvoicedPeriod: s.last_invoiced_period },
        today, inv.map((i) => ({ dueDate: i.due_date, paid: i.status === "paid" })), cfg);
      let issue: Record<string, unknown> | null = null;
      if (step.issueFor) {
        // Billing snapshot: occupied units (including tenants on notice) on the day the invoice is issued, across all properties.
        const [{ n }] = await sql`select count(*)::int n from public.units where org_id = ${s.org_id} and status in ('occupied', 'notice') and archived_at is null`;
        // A staff-scheduled pricing change takes effect with the first invoice for its effective month.
        const [change] = await sql`select id, to_version, to_custom_unit_price from public.pricing_changes
          where org_id = ${s.org_id} and status = 'scheduled' and effective_period <= ${step.issueFor} limit 1`;
        const built = buildIssue({
          period: step.issueFor, today, dueDate: addDays(today, cfg.dueDays), units: n,
          version: isVersion(s.pricing_version) ? s.pricing_version : "v1", customUnitPriceCents: s.custom_unit_price == null ? null : Number(s.custom_unit_price),
          change: change && isVersion(change.to_version) ? { id: change.id, toVersion: change.to_version, toCustomUnitPriceCents: change.to_custom_unit_price == null ? null : Number(change.to_custom_unit_price) } : null,
          // First invoice after the trial: the rest of that month by the day (v2). After that: the whole month, issued on the 1st.
          first: s.status === "trial" && step.status === "active",
          vatRegistered, vatRate,
        });
        if (!built) out.needsQuote++; // 200+ units on v2 with no agreed quote: no invoice until staff record one (admin console).
        else { issue = built; out.invoices++; if (built.change_id) out.pricingChanges++; }
      }
      if (issue || step.status !== s.status) { await sql`select public.subscription_apply(${s.org_id}, ${step.status}, ${issue ? sql.json(issue as never) : null})`; if (step.status !== s.status) out.changes++; }
      if (step.dunning) {
        const [open] = await sql`select number, amount, due_date::text from public.rentife_invoices where org_id = ${s.org_id} and status = 'open' order by due_date limit 1`;
        if (open) {
          const template = step.dunning === "due" ? "sub_due" : step.dunning === "overdue" ? "sub_overdue" : "sub_read_only";
          await sql`select public.queue_messages(${sql.json([{ org_id: s.org_id, kind: "alert", audience: "landlord", template,
            vars: { number: open.number, amount: Number(open.amount), date: addDays(open.due_date, cfg.graceDays) }, dedupe_key: `sub:${open.number}:${step.dunning}` }] as never)})`;
          out.reminders++;
          if (process.env.RESEND_API_KEY && !s.is_demo) {
            const owners = await sql`select p.email from public.memberships m join public.profiles p on p.user_id = m.user_id where p.email is not null and m.org_id = ${s.org_id} and m.role = 'owner'`.catch(() => []);
            for (const o of owners) await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
              body: JSON.stringify({ from: "Rentife <no-reply@rentife.co.ke>", to: o.email, subject: step.dunning === "read_only" ? "Your Rentife account is read-only" : `Rentife invoice ${open.number}`,
                html: `<p>Invoice ${open.number} for KSh ${(Number(open.amount) / 100).toLocaleString("en-KE")} is ${step.dunning === "due" ? "due today" : "unpaid"}. ${step.dunning === "read_only" ? "Your account is read-only until it is paid; tenant payments and receipts keep working." : ""}</p><p><a href="https://rentife.co.ke/app/subscription">Pay now</a></p>` }) }).catch(() => {});
          }
        }
      }
    }
    return out;
  });
}
