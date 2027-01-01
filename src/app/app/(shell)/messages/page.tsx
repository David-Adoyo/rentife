import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { appContext } from "@/lib/app/context";
import { ActionForm } from "@/components/app/ActionForm";
import { Card, Field, PageHeader, input } from "@/components/app/ui";
import { render, TONES, type TemplateKey } from "@/lib/messages";
import { emailConfigured, smsConfigured, whatsappConfigured } from "@/lib/messaging/providers";
import Link from "next/link";
import { unreachable } from "@/core/channels";
import { portalLink } from "@/lib/portal/link";
import { ShareMessage } from "@/components/app/ShareMessage";
import { createNotice, saveReminderSettings } from "../../message-actions";

export const metadata: Metadata = { title: "Messages" };

const STEPS: { off: number; label: string; key: TemplateKey; who: string }[] = [
  { off: -3, label: "3 days before: the itemised bill", key: "bill_due_soon", who: "Tenant" },
  { off: 0, label: "On the due date: the itemised bill", key: "bill_due_today", who: "Tenant" },
  { off: 3, label: "3 days late", key: "reminder_t_plus_3", who: "Tenant" },
  { off: 7, label: "7 days late", key: "reminder_t_plus_7", who: "Tenant, and you get an alert" },
  { off: 14, label: "14 days late", key: "landlord_overdue_summary", who: "You only (summary)" },
  { off: 30, label: "30 days late", key: "landlord_overdue_summary", who: "You only (summary)" },
];
const STATUS: Record<string, [string, string]> = {
  queued: ["Waiting", "bg-cream-100 text-ink-600"], sending: ["Sending", "bg-cream-100 text-ink-600"], sent: ["Sent", "bg-paid/10 text-paid"],
  delivered: ["Delivered", "bg-paid/10 text-paid"], failed: ["Failed", "bg-overdue/10 text-overdue"], no_provider: ["Not sent", "bg-partial/15 text-[#8a5c0f]"],
  no_consent: ["Emails turned off", "bg-vacant/15 text-[#5f5d55]"], simulated: ["Simulated (demo)", "bg-plum-100 text-plum-800"], skipped: ["Not needed (paid)", "bg-vacant/15 text-[#5f5d55]"],
  cancelled: ["Cancelled", "bg-vacant/15 text-[#5f5d55]"],
};
const KIND: Record<string, string> = { receipt: "Receipt", reminder: "Reminder", reminder_manual: "Reminder (by hand)", notice: "Notice", plan: "Payment plan", alert: "Alert to you", portal_link: "Portal link", otp: "Sign-in code", welcome: "Welcome", other: "Message" };
const when = (d: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(d));

export default async function Messages() {
  const { supabase, org, can, role } = await appContext();
  if (!can.edit) redirect("/app");
  const [{ data: rule }, { data: o }, { data: pay }, { data: sample }, { data: props }, { data: log }, { data: notices }, { data: holidays }, { data: live }] = await Promise.all([
    supabase.from("reminder_rules").select("offsets, tone, active").eq("org_id", org.id).is("property_id", null).maybeSingle(),
    supabase.from("organisations").select("quiet_start, quiet_end, is_demo, contact_phone").eq("id", org.id).single(),
    supabase.from("payment_settings").select("shortcode").eq("org_id", org.id).maybeSingle(),
    supabase.from("tenancies").select("rent_amount, tenants(full_name), units(unit_code, properties(name))").eq("org_id", org.id).neq("status", "ended").limit(1).maybeSingle(),
    supabase.from("properties").select("id, name").eq("org_id", org.id).is("archived_at", null).order("name"),
    supabase.from("message_outbox").select("id, kind, audience, channel, status, body, created_at, sent_at, scheduled_for, cost_cents, error, to_last3, tenancies(units(unit_code)), tenants(full_name, phones)")
      .eq("org_id", org.id).order("created_at", { ascending: false }).limit(80),
    supabase.from("notices").select("id, title, recipients, scheduled_for, created_at").eq("org_id", org.id).order("created_at", { ascending: false }).limit(10),
    supabase.from("public_holidays").select("day, name").gte("day", new Date().toISOString().slice(0, 10)).order("day").limit(6),
    supabase.from("tenancies").select("units(unit_code, properties(name)), tenants(id, full_name, phones, email, email_opt_out_at, consent_sms, consent_whatsapp, preferred_language, portal_link_version)").eq("org_id", org.id).neq("status", "ended").limit(1000),
  ]);
  const offsets = (rule?.offsets as number[] | undefined) ?? [-3, 0, 3, 7];
  const s = sample as unknown as { rent_amount: number; tenants: { full_name: string }; units: { unit_code: string; properties: { name: string } } } | null;
  const vars = {
    first_name: s?.tenants.full_name.split(" ")[0] ?? "Wanjiru", unit: s?.units.unit_code ?? "SUN-B4", unit_code: s?.units.unit_code ?? "SUN-B4", property: s?.units.properties.name ?? "Sunrise Court",
    // Preview of the itemised bill: rent plus an example water reading and garbage fee (the real message uses each tenant's own charges).
    month: "December", bill: `Rent ${((s?.rent_amount ?? 1500000) / 100).toLocaleString("en-KE")}, Water 9 units × KSh 150 = 1,350, Garbage collection 300`,
    amount: ((s?.rent_amount ?? 1500000) / 100 + 1650).toLocaleString("en-KE"), balance: ((s?.rent_amount ?? 1500000) / 100).toLocaleString("en-KE"), due_date: "5 Dec",
    paybill: pay?.shortcode ?? "{paybill}", link: "rentife.co.ke/p/…", manager_name: org.name, manager_phone: o?.contact_phone ?? "", count: "3", total: "45,000", days: "14",
  };
  const counts = (log ?? []).reduce<Record<string, number>>((a, m) => ({ ...a, [m.status]: (a[m.status] ?? 0) + 1 }), {});
  // Current tenants no message can reach yet, each with their welcome message ready to pass on by hand.
  const on = { whatsapp: whatsappConfigured(), email: emailConfigured(), sms: smsConfigured() };
  type Live = { units: { unit_code: string; properties: { name: string } }; tenants: { id: string; full_name: string; phones: string[]; email: string | null; email_opt_out_at: string | null; consent_sms: boolean; consent_whatsapp: boolean; preferred_language: string; portal_link_version: number } | null };
  const tenants = ((live ?? []) as unknown as Live[]).filter((x) => x.tenants);
  const missed = tenants.map((x) => {
    const t = x.tenants!;
    const why = unreachable({ phone: t.phones?.[0] ?? null, email: t.email, emailOff: !!t.email_opt_out_at, whatsappOk: t.consent_whatsapp, smsOk: t.consent_sms }, on);
    return why ? { id: t.id, name: t.full_name, unit: x.units.unit_code, phone: t.phones?.[0] ?? null, why, lang: (t.preferred_language === "sw" ? "sw" : "en") as "en" | "sw", first: t.full_name.split(/\s+/)[0], property: x.units.properties.name, link: portalLink(t.id, t.portal_link_version ?? 1) } : null;
  }).filter((x): x is NonNullable<typeof x> => !!x).sort((a, b) => a.unit.localeCompare(b.unit, undefined, { numeric: true }));
  const welcome = (m: (typeof missed)[number]) => pay?.shortcode
    ? render("welcome", m.lang, { first_name: m.first, property: m.property, paybill: pay.shortcode, unit_code: m.unit, link: `https://${m.link}` })
    : render("portal_link", m.lang, { property: m.property, unit: m.unit, link: `https://${m.link}` });
  const cost = (log ?? []).reduce((a, m) => a + (m.cost_cents ?? 0), 0);

  return (
    <div className="space-y-8">
      <PageHeader eyebrow={org.name} title="Messages" />
      {o?.is_demo ? (
        <p className="rounded-2xl bg-plum-100 px-5 py-4 text-sm text-plum-900">This is a demo organisation: messages are prepared and logged but never sent.</p>
      ) : on.whatsapp || on.email ? (
        <p className="rounded-2xl bg-plum-50 px-5 py-4 text-sm text-ink-700 ring-1 ring-plum-100">{on.whatsapp ? "Messages go by WhatsApp to tenants who agreed to it, and otherwise by email." : "Messages go to tenants by email. WhatsApp is coming soon."} Add an email address on each tenant’s page so nobody is missed.</p>
      ) : (
        <p className="rounded-2xl bg-partial/15 px-5 py-4 text-sm text-[#6b4a0c]">No way of sending messages is connected yet. They are prepared and listed below, and you can pass them on yourself.</p>
      )}

      {!!missed.length && (
        <Card>
          <h2 className="text-lg font-medium">Couldn’t reach: {missed.length} of {tenants.length} tenants</h2>
          <p className="mt-1 text-sm text-ink-600">{o?.is_demo ? "In a real account these tenants would get no messages until you add an email address." : "These tenants get no messages until you add an email address. Meanwhile, send them their personal link yourself: it shows their balance and receipts, so check the number first."}</p>
          <ul className="mt-3 max-h-[28rem] divide-y divide-line overflow-y-auto">
            {missed.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span><Link href={`/app/tenants/${m.id}`} className="font-medium text-plum-800 underline underline-offset-4">{m.name}</Link> · <span className="num">{m.unit}</span><span className="block text-ink-600">{m.why}</span></span>
                <ShareMessage text={welcome(m)} phone={m.phone} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
        <Card className="min-w-0">
          <h2 className="text-lg font-medium">Reminder schedule</h2>
          <p className="mt-1 text-sm text-ink-600">Sent at 9am. They stop the moment a tenant pays, and pause while a payment plan is active. Never between quiet hours, never on Sunday before noon, never on public holidays.</p>
          <ActionForm action={saveReminderSettings} submit="Save schedule" resetOnSuccess={false} className="mt-4 space-y-4">
            <ul className="divide-y divide-line rounded-xl border border-line">
              {STEPS.map((st) => (
                <li key={st.off}>
                  <label className="flex cursor-pointer items-start gap-3 p-3">
                    <input type="checkbox" name="offset" value={st.off} defaultChecked={offsets.includes(st.off)} className="mt-1 accent-plum-800" />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap justify-between gap-2 text-sm font-medium"><span>{st.label}</span><span className="text-xs font-normal text-ink-600">{st.who}</span></span>
                      <span className="mt-1 block rounded-lg bg-cream-100 px-3 py-2 text-xs text-ink-700 [overflow-wrap:anywhere]">{render(st.key, "en", { ...vars, days: String(Math.max(st.off, 7)) })}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Tone" htmlFor="tone"><select id="tone" name="tone" defaultValue={rule?.tone ?? "standard"} className={input}>{Object.entries(TONES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</select></Field>
              <Field label="Quiet from" htmlFor="quiet_start" hint={role === "owner" ? undefined : "Owner only"}><input id="quiet_start" name="quiet_start" type="time" disabled={role !== "owner"} defaultValue={String(o?.quiet_start ?? "21:00").slice(0, 5)} className={input} /></Field>
              <Field label="Quiet until" htmlFor="quiet_end"><input id="quiet_end" name="quiet_end" type="time" disabled={role !== "owner"} defaultValue={String(o?.quiet_end ?? "07:00").slice(0, 5)} className={input} /></Field>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={rule?.active ?? true} className="accent-plum-800" /> Reminders switched on</label>
          </ActionForm>
          {!!holidays?.length && <p className="mt-4 text-xs text-ink-600">Next public holidays (no reminders): {holidays.map((h) => `${new Date(h.day).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} ${h.name}`).join(" · ")}</p>}
        </Card>

        <div className="min-w-0 space-y-6">
          <Card>
            <h2 className="text-lg font-medium">English and Kiswahili</h2>
            <p className="mt-1 text-sm text-ink-600">Each tenant gets their chosen language. The Kiswahili is awaiting review by a native speaker.</p>
            {(["bill_due_soon", "receipt"] as TemplateKey[]).map((k) => (
              <div key={k} className="mt-3 grid gap-2 sm:grid-cols-2">
                <p className="rounded-lg bg-cream-100 p-3 text-xs [overflow-wrap:anywhere]"><b className="block text-[10px] uppercase tracking-wide text-pink-700">EN</b>{render(k, "en", { ...vars, receipt_no: "RCT-2026-000123", link: "rentife.co.ke/r/AB12CD34" })}</p>
                <p className="rounded-lg bg-cream-100 p-3 text-xs [overflow-wrap:anywhere]"><b className="block text-[10px] uppercase tracking-wide text-pink-700">SW</b>{render(k, "sw", { ...vars, receipt_no: "RCT-2026-000123", link: "rentife.co.ke/r/AB12CD34" })}</p>
              </div>
            ))}
          </Card>
          <Card>
            <h2 className="text-lg font-medium">Send a notice</h2>
            <p className="mt-1 text-sm text-ink-600">Water outage, fumigation, a meeting. Goes to current tenants by WhatsApp or email. For something urgent, also tell them in person.</p>
            <ActionForm action={createNotice} submit="Send notice" className="mt-4 space-y-3">
              <Field label="To" htmlFor="target"><select id="target" name="target" className={input}><option value="all">All my properties</option>{(props ?? []).map((p) => <option key={p.id} value={`p:${p.id}`}>{p.name}</option>)}</select></Field>
              <Field label="Title (for your records)" htmlFor="title"><input id="title" name="title" required maxLength={80} placeholder="Water outage" className={input} /></Field>
              <Field label="Message in English" htmlFor="body_en" hint="Starts with “<Property> notice:”. Keep it under 300 characters."><textarea id="body_en" name="body_en" required maxLength={300} rows={3} className={`${input} h-auto py-2`} placeholder="No water on Tuesday 9am–1pm for tank cleaning. Sorry for the inconvenience." /></Field>
              <Field label="Message in Kiswahili (optional)" htmlFor="body_sw"><textarea id="body_sw" name="body_sw" maxLength={300} rows={3} className={`${input} h-auto py-2`} /></Field>
              <Field label="Send later (optional)" htmlFor="when"><input id="when" name="when" type="datetime-local" className={input} /></Field>
            </ActionForm>
            {!!notices?.length && (
              <ul className="mt-4 divide-y divide-line border-t border-line text-sm">
                {notices.map((n) => <li key={n.id} className="flex justify-between gap-2 py-2"><span>{n.title}</span><span className="text-ink-600">{n.recipients} tenants · {when(n.scheduled_for)}</span></li>)}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-medium">Sent messages</h2>
          <p className="text-sm text-ink-600">{Object.entries(counts).map(([k, n]) => `${n} ${STATUS[k]?.[0].toLowerCase() ?? k}`).join(" · ") || "None yet"}{cost ? ` · cost KSh ${(cost / 100).toFixed(2)}` : ""}</p>
        </div>
        {!log?.length ? <p className="mt-3 text-ink-600">Receipts, reminders and notices will appear here.</p> : (
          <ul className="mt-3 divide-y divide-line">
            {log.map((m) => {
              const [label, cls] = STATUS[m.status] ?? [m.status, "bg-cream-100"];
              const unit = (m.tenancies as unknown as { units: { unit_code: string } } | null)?.units?.unit_code;
              const who = m.audience === "landlord" ? "You" : `${(m.tenants as unknown as { full_name: string } | null)?.full_name ?? ""}${unit ? ` · ${unit}` : ""}`;
              return (
                <li key={m.id} className="flex flex-wrap items-start gap-x-4 gap-y-1 py-3 text-sm sm:flex-nowrap">
                  <span className="num w-28 shrink-0 text-ink-600">{when(m.sent_at ?? m.scheduled_for)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{KIND[m.kind] ?? m.kind} · {who}{m.to_last3 ? <span className="num font-normal text-ink-600"> · ***{m.to_last3}</span> : null}</span>
                    {m.body && <span className="block text-ink-600 [overflow-wrap:anywhere]">{m.body}</span>}
                    {m.error && m.status !== "skipped" && <span className="block text-xs text-overdue">{m.error}</span>}
                    {m.body && m.audience === "tenant" && m.kind !== "otp" && ["no_provider", "no_consent", "failed"].includes(m.status) && <span className="mt-2 block"><ShareMessage text={m.body} phone={(m.tenants as unknown as { phones: string[] } | null)?.phones?.[0]} /></span>}
                  </span>
                  <span className="w-16 shrink-0 text-xs uppercase text-ink-600">{m.channel}</span>
                  <span className={`w-32 shrink-0 rounded-full px-2.5 py-0.5 text-center text-xs font-semibold ${cls}`}>{label}</span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
