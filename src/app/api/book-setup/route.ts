import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { leadPhone } from "@/core/lead-phone";
import { placeholders } from "@/content/site";

/**
 * Book-a-setup lead intake (masterplan §9.3). Valid leads are saved to `rentife.leads`.
 * Each new lead is emailed to the Rentife team (info@) so nobody has to check the admin console.
 * TODO: send the WhatsApp confirmation to the landlord once the WhatsApp Business account exists.
 */
const TEAM_INBOX = "info@rentife.co.ke";
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Emails the team. Returns whether the email was accepted. saved = false: the database refused it, so this email is the only copy. */
async function notifyTeam(l: { name: string; phone: string; units: number; area: string; time: string; source: string }, saved = true): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) { console.warn("[lead] RESEND_API_KEY not set; team not emailed"); return false; }
  const row = (k: string, v: string) => `<tr><td style="padding:6px 12px 6px 0;color:#6b5c68">${k}</td><td style="padding:6px 0;font-weight:600">${esc(v)}</td></tr>`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "Rentife <no-reply@rentife.co.ke>", to: TEAM_INBOX,
      subject: `${saved ? "" : "NOT SAVED, ACT NOW: "}New setup request: ${l.name}, ${l.units} units, ${l.area}`,
      html: `<div style="font-family:Helvetica,Arial,sans-serif;max-width:520px;color:#1a1219"><h1 style="font-size:20px">New setup request</h1>
        ${saved ? "" : "<p><b>This request could not be saved to the admin console. This email is the only record of it.</b></p>"}
        <table style="font-size:15px">${row("Name", l.name)}${row("Phone", l.phone)}${row("Units", String(l.units))}${row("Area", l.area)}${row("Best time", l.time)}${row("Came from", l.source || "website")}</table>
        <p style="font-size:15px;color:#4a3f48">Call within one working day. All leads: <a href="https://rentife.co.ke/admin">admin console</a>.</p></div>`,
    }),
  });
  if (!res.ok) console.error("[lead] team email failed", res.status, (await res.text()).slice(0, 200));
  return res.ok;
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ errors: { form: "Invalid request." } }, { status: 400 });
  }

  const str = (k: string) => (typeof body[k] === "string" ? (body[k] as string).trim() : "");

  // Honeypot: real visitors never see or fill this field. Pretend success to bots.
  if (str("company")) return NextResponse.json({ ok: true });

  const name = str("name");
  const phone = leadPhone(str("phone"));
  const units = Number(str("units"));
  const area = str("area");
  const time = str("time");
  const source = str("source").replace(/[^\w ./-]/g, "").slice(0, 120) || "book-setup";

  const errors: Record<string, string> = {};
  if (name.length < 2 || name.length > 100) errors.name = "Please enter your name.";
  if (!phone) errors.phone = "Enter a mobile number like 0712 345 678. Outside Kenya, include the country code, like +44 7700 900123.";
  if (!Number.isInteger(units) || units < 1 || units > 10000) errors.units = "Enter the number of units.";
  if (area.length < 2 || area.length > 100) errors.area = "Tell us the area, e.g. Kasarani.";
  if (!["morning", "afternoon", "evening"].includes(time)) errors.time = "Choose a time.";
  if (!phone || Object.keys(errors).length) return NextResponse.json({ errors }, { status: 422 });

  const sql = db();

  if (!sql) {
    // Local development without a database: never pretend a lead was saved in production.
    if (process.env.NODE_ENV === "production" && process.env.VERCEL) {
      console.error("[lead] DATABASE_URL is not set; lead not saved");
      return NextResponse.json({ errors: { form: "Bookings are temporarily unavailable. Please try again shortly." } }, { status: 503 });
    }
    console.info("[lead:dev]", JSON.stringify({ name, phone, units, area, time }));
    return NextResponse.json({ ok: true });
  }

  try {
    await sql`
      insert into rentife.leads (name, phone, units, area, best_time, source)
      values (${name}, ${phone}, ${units}, ${area}, ${time}, ${source})
    `;
  } catch (err) {
    console.error("[lead] insert failed", err instanceof Error ? err.message : err);
    // Don’t lose the enquiry: if the team can be emailed, it has still reached a person.
    if (await notifyTeam({ name, phone, units, area, time, source }, false).catch(() => false)) return NextResponse.json({ ok: true });
    return NextResponse.json({ errors: { form: `We couldn’t save your request. Please try again, or WhatsApp us on ${placeholders.SUPPORT_WHATSAPP}.` } }, { status: 500 });
  }

  // The lead is saved; a failed email must not lose it or show the landlord an error.
  await notifyTeam({ name, phone, units, area, time, source }).catch((e) => console.error("[lead] team email error", e));
  return NextResponse.json({ ok: true });
}
