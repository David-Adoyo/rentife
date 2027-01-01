import "server-only";
import { inQuiet, iso, nextAllowed, nowKE } from "@/core/reminders";
import { render, TEMPLATES, type TemplateKey } from "@/lib/messages";
import { withJobsDb, type Sql } from "@/lib/db/short";
import { emailOffUrl, portalLink } from "@/lib/portal/link";
import { siteUrl } from "@/lib/app/safe-next";
import { channelsFor, unreachable, type Channel, type Contact } from "@/core/channels";
import { tenantEmail } from "@/core/tenant-email";
import { receiptPdf } from "@/lib/pdf/receipt-file";
import { emailConfigured, sendEmail, sendSms, sendWhatsApp, smsConfigured, whatsappConfigured, type SendResult } from "./providers";
import { buildBill, monthName } from "@/core/bill";

const money = (c: number) => (c / 100).toLocaleString("en-KE", { maximumFractionDigits: 0 });
const shortDate = (d: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Nairobi" }).format(new Date(`${d}T12:00:00+03:00`));
const host = () => siteUrl().replace(/^https?:\/\//, "");
/** Messages the tenant triggered themselves go out at any hour; everything else respects quiet hours. */
const TRANSACTIONAL = new Set(["receipt", "otp", "portal_link"]);
/** Reminder kinds stop as soon as nothing is owed. */
const STOP_ON_PAID = new Set(["reminder", "reminder_manual"]);

type Row = { id: string; org_id: string; tenancy_id: string | null; tenant_id: string | null; kind: string; audience: string; template: string;
  vars: Record<string, unknown>; receipt_id: string | null; notice_id: string | null; plan_id: string | null; attempts: number; tried?: string[] };

/** Stop starting new messages after this long: the job is cut off at 60 seconds, and the rest go in the next run. */
const BUDGET_MS = 40_000;
const BATCH = 20;

/** Send what is due, up to `limit`. Returns counts by outcome. */
export async function sendDue(limit = 200): Promise<Record<string, number>> {
  return withJobsDb(async (sql) => {
    const out: Record<string, number> = {};
    const started = Date.now();
    const holidays = new Set((await sql`select day::text from public.public_holidays where day >= current_date - 1 and day < current_date + 30`).map((h) => h.day as string));
    for (let left = limit; left > 0 && Date.now() - started < BUDGET_MS; left -= BATCH) {
     const rows = await sql<Row[]>`select * from public.claim_outbox(${Math.min(BATCH, left)})`;
     if (!rows.length) break;
     for (const m of rows) {
      const r = await sendOne(sql, m, holidays).catch((e) => ({ status: "failed", error: e instanceof Error ? e.message : "error" } as Outcome));
      await sql`select public.outbox_result(${m.id}, ${r.status}, ${r.channel ?? null}, ${r.body ?? null}, ${r.lang ?? null}, ${r.last3 ?? null},
        ${r.providerRef ?? null}, ${r.cost ?? null}, ${r.error ?? null}, ${r.retryAt ?? null})`;
      const k = r.retryAt ? "deferred" : r.status;
      out[k] = (out[k] ?? 0) + 1;
     }
    }
    return out;
  });
}

type Outcome = { status: string; channel?: string; body?: string; lang?: string; last3?: string; providerRef?: string; cost?: number; error?: string; retryAt?: string };

async function sendOne(sql: Sql, m: Row, holidays: Set<string>): Promise<Outcome> {
  const [org] = await sql`select o.name, o.quiet_start::text qs, o.quiet_end::text qe, o.is_demo, o.contact_phone, ps.shortcode, ps.method
    from public.organisations o left join public.payment_settings ps on ps.org_id = o.id where o.id = ${m.org_id}`;
  if (!org) return { status: "cancelled", error: "organisation not found" };
  const quiet = { start: String(org.qs).slice(0, 5), end: String(org.qe).slice(0, 5) };

  // Who, in which language, by which channel
  let contact: Contact = { phone: null, email: null, whatsappOk: false, emailOff: false, smsOk: true };
  let billLines: { label: string; detail?: string; amount: string }[] | undefined;
  let phone: string | null = null, lang: "en" | "sw" = "en", firstName = "", unit = "", unitCode = "", property = "", tenancy: Record<string, unknown> | null = null;
  if (m.audience === "landlord") {
    phone = org.contact_phone;
  } else {
    const [t] = await sql`select tn.full_name, tn.phones, tn.preferred_language::text lang, tn.consent_sms, tn.consent_whatsapp, tn.email, tn.email_opt_out_at, tn.portal_link_version,
        u.unit_code, u.label, p.name property, te.status, coalesce(b.balance, 0) balance
      from public.tenants tn left join public.tenancies te on te.id = ${m.tenancy_id}
      left join public.units u on u.id = te.unit_id left join public.properties p on p.id = u.property_id
      left join public.tenancy_balances b on b.tenancy_id = te.id where tn.id = ${m.tenant_id}`;
    if (!t) return { status: "cancelled", error: "tenant not found" };
    tenancy = t;
    phone = (t.phones as string[])?.[0] ?? null; lang = t.lang === "sw" ? "sw" : "en"; 
    contact = { phone, email: t.email ?? null, whatsappOk: !!t.consent_whatsapp, emailOff: !!t.email_opt_out_at, smsOk: !!t.consent_sms };
    firstName = String(t.full_name).split(/\s+/)[0]; unit = String(t.label ?? ""); unitCode = String(t.unit_code ?? ""); property = String(t.property ?? "");
    if (STOP_ON_PAID.has(m.kind)) {
      if (Number(t.balance) <= 0) return { status: "skipped", error: "Paid before the reminder went out" };
      const [plan] = await sql`select 1 from public.payment_plans where tenancy_id = ${m.tenancy_id} and status = 'active'`;
      if (plan && m.kind === "reminder") return { status: "skipped", error: "Payment plan active" };
    }
  }
  if (m.audience === "landlord" && !phone) return { status: "failed", error: "No phone number" };

  // Quiet hours, Sundays before noon, holidays (tenants only, not for messages they triggered)
  if (m.audience === "tenant" && !TRANSACTIONAL.has(m.kind)) {
    const now = nowKE();
    const ok = nextAllowed(now.date, now.time, quiet, holidays);
    if (ok.date !== now.date || ok.time !== now.time) return { status: "queued", retryAt: iso(ok.date, ok.time) };
  } else if (m.audience === "landlord" && inQuiet(nowKE().time, quiet)) {
    const now = nowKE(); const ok = nextAllowed(now.date, now.time, quiet, new Set());
    return { status: "queued", retryAt: iso(ok.date, ok.time) };
  }

  // Fill in the template
  const v = m.vars as Record<string, string | number>;
  let billKey: TemplateKey | null = null;
  const vars: Record<string, string> = { first_name: firstName, property, unit: unitCode || unit, unit_code: unitCode, paybill: String(org.shortcode ?? ""), pay_method: String(org.method ?? "") };
  if (m.audience === "tenant" && m.tenant_id) vars.link = portalLink(m.tenant_id, Number(tenancy?.portal_link_version ?? 1));
  if (m.template === "receipt" || m.template === "overpayment") {
    Object.assign(vars, { amount: money(Number(v.amount)), receipt_no: String(v.receipt_no), balance: money(Number(v.balance)), credit: money(Number(v.credit ?? 0)), link: `${host()}/r/${v.verify_code}` });
  } else if (m.kind === "reminder" || m.kind === "reminder_manual") {
    const bal = Number(tenancy?.balance ?? v.balance ?? 0);
    Object.assign(vars, { amount: money(Math.min(Number(v.amount ?? bal), bal)), balance: money(bal), due_date: v.due_date ? shortDate(String(v.due_date)) : "", manager_name: org.name, manager_phone: org.contact_phone ?? "" });
    // Before and on the due date: send the itemised bill (rent, each utility with units × rate, fixed charges, earlier balance).
    if (!m.plan_id && v.due_date && (m.template === "reminder_t_minus_3" || m.template === "reminder_t0") && m.tenancy_id) {
      const due = String(v.due_date).slice(0, 10);
      const rows = await sql`select cb.charge_type, ct.name type_name, cb.period, cb.outstanding, cb.description, cb.source, cb.due_date::text due_date
        from public.charge_balances cb left join public.charge_types ct on ct.org_id = cb.org_id and ct.code = cb.charge_type
        where cb.tenancy_id = ${m.tenancy_id} and cb.outstanding > 0 and cb.due_date <= ${due}::date`;
      const bill = buildBill(rows.map((r) => ({ charge_type: r.charge_type, type_name: r.type_name, period: r.period, outstanding: Number(r.outstanding), description: r.description, source: r.source, due_date: r.due_date })), due, lang === "sw" ? "sw" : "en");
      if (bill.lines.length) {
        billLines = bill.lines.map((l) => ({ label: l.label, detail: l.detail, amount: money(l.amount) }));
        Object.assign(vars, { bill: bill.text, month: monthName(due, lang === "sw" ? "sw" : "en"), amount: money(bill.total) });
        billKey = m.template === "reminder_t0" ? "bill_due_today" : "bill_due_soon";
      }
    }
  } else if (m.template === "notice_broadcast") {
    if (m.notice_id) {
      const [n] = await sql`select body_en, body_sw from public.notices where id = ${m.notice_id}`;
      vars.message = lang === "sw" && n?.body_sw ? n.body_sw : n?.body_en ?? "";
    } else {
      // direct messages (move-out alert to the landlord, inspection report ready) carry their own text
      vars.message = String(v.message ?? "");
      if (v.property) vars.property = String(v.property);
      if (!vars.property) vars.property = org.name;
    }
  } else if (m.template === "plan_created") {
    const ins = await sql`select due_date::text d, amount from public.plan_instalments where plan_id = ${m.plan_id} order by n`;
    vars.instalments = ins.map((i) => `KSh ${money(Number(i.amount))} on ${shortDate(i.d)}`).join(", ");
  } else if (m.template.startsWith("sub_")) {
    Object.assign(vars, { number: String(v.number), amount: money(Number(v.amount)), date: shortDate(String(v.date ?? "")), link: `${host()}/app/subscription` });
  } else if (m.template === "tax_due") {
    Object.assign(vars, { period: String(v.period), tax: money(Number(v.tax)), due_date: shortDate(String(v.due_date)), link: `${host()}/app/tax` });
  } else if (m.audience === "landlord") {
    Object.assign(vars, { count: String(v.count), total: money(Number(v.total)), days: String(v.days), link: `${host()}/app/tenants` });
  } else {
    for (const [k, val] of Object.entries(v)) vars[k] = String(val);
  }
  const key = billKey ?? ((m.template in TEMPLATES ? m.template : "notice_broadcast") as TemplateKey);
  const body = render(key, lang, vars);
  // Sign-in codes are never stored readable (landlords can see the message log).
  const logged = m.kind === "otp" ? body.replace(/\b\d{6}\b/, "••••••") : body;
  const last3 = phone?.replace(/\D/g, "").slice(-3);
  const base = { body: logged, lang, last3 };

  if (m.audience === "landlord") {
    if (org.is_demo) return { ...base, status: "simulated", channel: "sms" };
    return finish(m, base, "sms", await sendSms(phone!, body));
  }

  const on = { whatsapp: whatsappConfigured(), email: emailConfigured(), sms: smsConfigured() };
  const order = channelsFor(contact, org.is_demo ? { whatsapp: true, email: true, sms: true } : on, { tried: m.tried, own: m.kind === "otp" });
  if (org.is_demo) return { ...base, status: "simulated", channel: order[0] ?? "sms" };
  if (!order.length) {
    const why = m.tried?.length ? "WhatsApp didn’t deliver it, and there is no other way to reach this tenant" : unreachable(contact, on) ?? "No way to reach this tenant";
    return { ...base, status: contact.emailOff && contact.email ? "no_consent" : "no_provider", error: why };
  }
  let last: { channel: Channel; r: SendResult } | null = null;
  for (const channel of order) {
    let r: SendResult;
    if (channel === "whatsapp") {
      const names = [...TEMPLATES[key][lang].matchAll(/\{(\w+)\}/g)].map((x) => x[1]); // template placeholder order
      r = await sendWhatsApp(phone!, key, lang, names.map((n) => vars[n] ?? ""));
    } else if (channel === "email") {
      const pdf = m.receipt_id && m.tenant_id ? await receiptPdf(m.tenant_id, m.receipt_id).catch(() => null) : null; // the receipt still goes without its PDF
      const offUrl = m.kind === "otp" ? null : emailOffUrl(m.tenant_id!);
      const mail = tenantEmail({ key, lang, vars, phoneText: body, lines: billLines, landlord: property || org.name, attached: !!pdf, offUrl });
      r = await sendEmail({ ...mail, to: contact.email!, ...(offUrl ? { headers: { "List-Unsubscribe": `<${offUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } } : {}),
        ...(pdf ? { attachments: [pdf] } : {}) }, `outbox-${m.id}`);
    } else r = await sendSms(phone!, body);
    last = { channel, r };
    if (r.ok) break;
  }
  return finish(m, { ...base, last3: last!.channel === "email" ? undefined : last3 }, last!.channel, last!.r);
}

/** Record an attempt; something temporary is tried again, later each time, up to three times. */
function finish(m: Row, base: Pick<Outcome, "body" | "lang" | "last3">, channel: Channel, r: SendResult): Outcome {
  if (r.ok) return { ...base, status: "sent", channel, providerRef: r.id, cost: r.costCents };
  if (r.status === "not_configured") return { ...base, status: "no_provider", channel, error: `${channel === "sms" ? "SMS" : channel} isn’t connected` };
  if ((r.retry || channel === "sms") && m.attempts < 3) return { ...base, status: "queued", channel, error: r.error, retryAt: new Date(Date.now() + m.attempts * 5 * 60e3).toISOString() };
  return { ...base, status: "failed", channel, error: r.error };
}
