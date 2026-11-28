import type { Metadata } from "next";
import { adminDb } from "@/lib/admin/db";
import { requireAdmin } from "@/lib/admin/session";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { ConsoleForm } from "@/components/admin/ConsoleForm";
import { addTaxConfig, announcement, saveSettings, setFlag } from "../console-actions";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";
const input = "mt-1 block h-10 w-full rounded-[6px] border border-line bg-white px-3 text-sm";
const card = "rounded-2xl bg-white p-5 shadow-soft";

export default async function Settings() {
  const admin = await requireAdmin();
  const sql = adminDb();
  const settings = Object.fromEntries((await sql`select key, value from public.platform_settings`).map((r) => [r.key, r.value]));
  const tax = await sql`select * from public.tax_config order by effective_from desc`;
  const flags = await sql`select f.key, f.enabled, o.name from public.feature_flags f left join public.organisations o on o.id = f.org_id order by f.key`;
  const ann = await sql`select id, message, tone, starts_at, ends_at from public.announcements order by created_at desc limit 10`;
  return (
    <>
      <AdminHeader email={admin.email} active="/admin/settings" />
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-8">
        <h1 className="text-4xl font-medium tracking-tight">Settings</h1>
        <section className={card}>
          <h2 className="text-lg font-medium">Subscriptions</h2>
          <ConsoleForm action={saveSettings} submit="Save" className="mt-3 grid gap-3 sm:grid-cols-5 sm:items-end" button="btn btn-primary h-10 min-h-10">
            <label className="text-sm">Trial days<input name="trial_days" defaultValue={String(settings.trial_days ?? 30)} className={input} /></label>
            <label className="text-sm">Grace days<input name="grace_days" defaultValue={String(settings.grace_days ?? 14)} className={input} /></label>
            <label className="text-sm">Invoice due (days)<input name="invoice_due_days" defaultValue={String(settings.invoice_due_days ?? 7)} className={input} /></label>
            <label className="text-sm">Rentife Paybill<input name="rentife_paybill" defaultValue={settings.rentife_paybill ?? ""} placeholder="not set" className={input} /></label>
          </ConsoleForm>
        </section>
        <section className={card}>
          <h2 className="text-lg font-medium">Tax configuration</h2>
          <p className="text-sm text-ink-600">Landlords see the newest row whose date has arrived. Add a new row for a change; keep the old one for history.</p>
          <ul className="mt-2 text-sm">{tax.map((t) => <li key={String(t.effective_from)} className="num">{String(t.effective_from).slice(0, 10)}: {t.rate_bp / 100}% · due {t.due_day}th · band KSh {(Number(t.band_min) / 100).toLocaleString()}–{(Number(t.band_max) / 100).toLocaleString()} · non-resident {t.non_resident_rate_bp / 100}% · <span className="text-ink-600">{t.note}</span></li>)}</ul>
          <ConsoleForm action={addTaxConfig} submit="Add or update" className="mt-3 grid gap-3 sm:grid-cols-4 sm:items-end">
            <label className="text-sm">Effective from<input name="effective_from" type="date" required className={input} /></label>
            <label className="text-sm">Rate %<input name="rate" defaultValue="7.5" className={input} /></label>
            <label className="text-sm">Due day<input name="due_day" defaultValue="20" className={input} /></label>
            <label className="text-sm">Non-resident %<input name="nr_rate" defaultValue="30" className={input} /></label>
            <label className="text-sm">Band from KSh<input name="band_min" defaultValue="288000" className={input} /></label>
            <label className="text-sm">Band to KSh<input name="band_max" defaultValue="15000000" className={input} /></label>
            <label className="text-sm sm:col-span-2">Source note (required)<input name="note" required className={input} /></label>
          </ConsoleForm>
        </section>
        <section className={card}>
          <h2 className="text-lg font-medium">Feature flags</h2>
          <ul className="mt-2 text-sm">{flags.map((f, k) => <li key={k}>{f.key} · {f.enabled ? "on" : "off"} · {f.name ?? "everyone"}</li>)}{!flags.length && <li className="text-ink-600">None set.</li>}</ul>
          <ConsoleForm action={setFlag} submit="Set flag" className="mt-3 flex flex-wrap items-end gap-2">
            <input name="key" placeholder="flag_key" aria-label="Flag key" required className={`${input} mt-0 w-48`} />
            <input name="org_id" placeholder="organisation id (blank = everyone)" aria-label="Organisation id" className={`${input} mt-0 w-80`} />
            <select name="enabled" aria-label="On or off" className={`${input} mt-0 w-24`}><option value="1">On</option><option value="0">Off</option></select>
          </ConsoleForm>
        </section>
        <section className={card}>
          <h2 className="text-lg font-medium">Announcements</h2>
          <p className="text-sm text-ink-600">Shown at the top of every landlord’s app.</p>
          <ul className="mt-2 space-y-1 text-sm">{ann.map((a) => <li key={a.id} className="flex flex-wrap items-center gap-2">{a.message} <span className="text-ink-600">· {a.tone} · {a.ends_at && new Date(a.ends_at) < new Date() ? "ended" : "live"}</span>
            {!(a.ends_at && new Date(a.ends_at) < new Date()) && <ConsoleForm action={announcement} submit="End"><input type="hidden" name="end" value={a.id} /></ConsoleForm>}</li>)}</ul>
          <ConsoleForm action={announcement} submit="Publish" className="mt-3 flex flex-wrap items-end gap-2">
            <input name="message" required placeholder="Message" aria-label="Message" className={`${input} mt-0 min-w-72 flex-1`} />
            <select name="tone" aria-label="Tone" className={`${input} mt-0 w-28`}><option value="info">Info</option><option value="warning">Warning</option></select>
            <input name="ends_at" type="datetime-local" aria-label="Ends" className={`${input} mt-0 w-52`} />
          </ConsoleForm>
        </section>
      </main>
    </>
  );
}
