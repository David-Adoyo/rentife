import "server-only";
import { inQuiet, iso, nextAllowed, nowKE } from "@/core/reminders";
import { render, TEMPLATES, type TemplateKey } from "@/lib/messages";
import { withJobsDb, type Sql } from "@/lib/db/short";
import { portalLink } from "@/lib/portal/link";
import { siteUrl } from "@/lib/app/safe-next";
import { sendSms, sendWhatsApp } from "./providers";
import { buildBill, monthName } from "@/core/bill";

const money = (c: number) => (c / 100).toLocaleString("en-KE", { maximumFractionDigits: 0 });
const shortDate = (d: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Nairobi" }).format(new Date(`${d}T12:00:00+03:00`));
const host = () => siteUrl().replace(/^https?:\/\//, "");
/** Messages the tenant triggered themselves go out at any hour; everything else respects quiet hours. */
const TRANSACTIONAL = new Set(["receipt", "otp", "portal_link"]);
/** Reminder kinds stop as soon as nothing is owed. */
const STOP_ON_PAID = new Set(["reminder", "reminder_manual"]);

type Row = { id: string; org_id: string; tenancy_id: string | null; tenant_id: string | null; kind: string; audience: string; template: string;
  vars: Record<string, unknown>; receipt_id: string | null; notice_id: string | null; plan_id: string | null; attempts: number };

/** Send everything that is due. Returns counts by outcome. */
export async function sendDue(limit = 200): Promise<Record<string, number>> {
  return withJobsDb(async (sql) => {
    const rows = await sql<Row[]>`select * from public.claim_outbox(${limit})`;
    const out: Record<string, number> = {};
    const holidays = new Set((await sql`select day::text from public.public_holidays where day >= current_date - 1 and day < current_date + 30`).map((h) => h.day as string));
    for (const m of rows) {
      const r = await sendOne(sql, m, holidays).catch((e) => ({ status: "failed", error: e instanceof Error ? e.message : "error" } as Outcome));
      await sql`select public.outbox_result(${m.id}, ${r.status}, ${r.channel ?? null}, ${r.body ?? null}, ${r.lang ?? null}, ${r.last3 ?? null},
        ${r.providerRef ?? null}, ${r.cost ?? null}, ${r.error ?? null}, ${r.retryAt ?? null})`;
      const k = r.retryAt ? "deferred" : r.status;
      out[k] = (out[k] ?? 0) + 1;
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
  let phone: string | null = null, lang: "en" | "sw" = "en", smsOk = true, waOk = false, firstName = "", unit = "", unitCode = "", property = "", tenancy: Record<string, unknown> | null = null;
  if (m.audience === "landlord") {
    phone = org.contact_phone;
  } else {
    const [t] = await sql`select tn.full_name, tn.phones, tn.preferred_language::text lang, tn.consent_sms, tn.consent_whatsapp, tn.portal_link_version,
        u.unit_code, u.label, p.name property, te.status, coalesce(b.balance, 0) balance
      from public.tenants tn left join public.tenancies te on te.id = ${m.tenancy_id}
      left join public.units u on u.id = te.unit_id left join public.properties p on p.id = u.property_id
      left join public.tenancy_balances b on b.tenancy_id = te.id where tn.id = ${m.tenant_id}`;
    if (!t) return { status: "cancelled", error: "tenant not found" };
    tenancy = t;
    phone = (t.phones as string[])?.[0] ?? null; lang = t.lang === "sw" ? "sw" : "en"; smsOk = !!t.consent_sms; waOk = !!t.consent_whatsapp;
    firstName = String(t.full_name).split(/\s+/)[0]; unit = String(t.label ?? ""); unitCode = String(t.unit_code ?? ""); property = String(t.property ?? "");
    if (STOP_ON_PAID.has(m.kind)) {
      if (Number(t.balance) <= 0) return { status: "skipped", error: "Paid before the reminder went out" };
      const [plan] = await sql`select 1 from public.payment_plans where tenancy_id = ${m.tenancy_id} and status = 'active'`;
      if (plan && m.kind === "reminder") return { status: "skipped", error: "Payment plan active" };
    }
  }
  if (!phone) return { status: "failed", error: "No phone number" };
  if (m.audience === "tenant" && !smsOk && !waOk) return { status: "no_consent" };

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
  const vars: Record<string, string> = { first_name: firstName, property, unit: unitCode || unit, unit_code: unitCode, paybill: String(org.shortcode ?? "") };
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
  const last3 = phone.replace(/\D/g, "").slice(-3);

  if (org.is_demo) return { status: "simulated", channel: "sms", body: logged, lang, last3 };
  if (m.audience === "tenant" && waOk && !TRANSACTIONAL.has(m.kind)) {
    const names = [...TEMPLATES[key][lang].matchAll(/\{(\w+)\}/g)].map((x) => x[1]); // template placeholder order
    const wa = await sendWhatsApp(phone, key, lang, names.map((n) => vars[n] ?? ""));
    if (wa.ok) return { status: "sent", channel: "whatsapp", body: logged, lang, last3, providerRef: wa.id };
    if (!smsOk) return { status: wa.status === "not_configured" ? "no_provider" : "failed", channel: "whatsapp", body: logged, lang, last3, error: wa.error };
  }
  const sms = await sendSms(phone, body);
  if (sms.status === "not_configured") return { status: "no_provider", channel: "sms", body: logged, lang, last3 };
  if (!sms.ok && m.attempts < 3) return { status: "queued", channel: "sms", body: logged, lang, last3, error: sms.error, retryAt: new Date(Date.now() + m.attempts * 5 * 60e3).toISOString() };
  return { status: sms.ok ? "sent" : "failed", channel: "sms", body: logged, lang, last3, providerRef: sms.id, cost: sms.costCents, error: sms.error };
}
