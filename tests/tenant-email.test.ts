import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { channelsFor, unreachable, type Contact } from "../src/core/channels";
import { headerText, tenantEmail } from "../src/core/tenant-email";
import { render, TEMPLATES, type TemplateKey } from "../src/lib/messages";
import { verifyMeta, verifyResend } from "../src/lib/messaging/signatures";
let n = 0; const ok = (name: string, v: unknown) => { assert.ok(v, name); n++; }; const eq = (name: string, a: unknown, b: unknown) => { assert.deepEqual(a, b, name); n++; };

const all = { whatsapp: true, email: true, sms: true }, c: Contact = { phone: "+254712345678", email: "a@b.co", whatsappOk: true, emailOff: false, smsOk: true };
eq("WhatsApp, then email, then SMS", channelsFor(c, all), ["whatsapp", "email", "sms"]);
eq("no WhatsApp without the tenant's agreement", channelsFor({ ...c, whatsappOk: false }, all), ["email", "sms"]);
eq("only what is connected", channelsFor(c, { whatsapp: false, email: true, sms: false }), ["email"]);
eq("after WhatsApp failed, email is next", channelsFor(c, { ...all, sms: false }, { tried: ["whatsapp"] }), ["email"]);
eq("emails turned off", channelsFor({ ...c, emailOff: true }, { whatsapp: false, email: true, sms: false }), []);
eq("…except a sign-in code they just asked for", channelsFor({ ...c, emailOff: true }, { whatsapp: false, email: true, sms: false }, { own: true }), ["email"]);
eq("email works without a phone", channelsFor({ ...c, phone: null }, all), ["email"]);
const now = { whatsapp: false, email: true, sms: false };
eq("why: no email", unreachable({ ...c, email: null }, now), "No email address");
eq("why: turned off", unreachable({ ...c, emailOff: true }, now), "Turned emails off");
eq("reachable", unreachable(c, now), null);

const vars: Record<string, string> = { first_name: "Wanjiru", property: "Sunrise Court", unit: "SUN-B4", unit_code: "SUN-B4", paybill: "123456", pay_method: "paybill", link: "rentife.co.ke/p/abc", amount: "16,650", balance: "0", credit: "500", receipt_no: "RCT-1", due_date: "5 Jan", month: "January", bill: "Rent 15,000", manager_name: "Mwangaza", manager_phone: "0712 000 000", instalments: "KSh 5,000 on 5 Jan", message: "No water on Tuesday", meter: "Water", reading: "121", consumption: "9", period: "January", ticket_no: "7", status: "assigned", code: "123456" };
const tenantKeys: TemplateKey[] = ["welcome", "portal_link", "receipt", "overpayment", "bill_due_soon", "bill_due_today", "reminder_t_minus_3", "reminder_t0", "reminder_t_plus_3", "reminder_t_plus_7", "plan_created", "notice_broadcast", "meter_bill", "ticket_update", "otp"];
for (const key of tenantKeys) for (const lang of ["en", "sw"] as const) {
  const m = tenantEmail({ key, lang, vars, phoneText: render(key, lang, vars), landlord: "Sunrise Court", offUrl: key === "otp" ? null : "https://rentife.co.ke/p/email/x" });
  ok(`${key}/${lang}: nothing left unfilled`, !/\{\w+\}|undefined/.test(m.subject + m.html + m.text));
  ok(`${key}/${lang}: no phone-only wording`, !/\btap\b|\breply if\b|jibu kama|bofya/i.test(m.text));
  ok(`${key}/${lang}: can be turned off`, key === "otp" || m.html.includes("/p/email/x"));
  ok(`${key}/${lang}: address only on the button`, key === "otp" || (m.text.match(/rentife\.co\.ke\/p\/abc/g) ?? []).length === 1);
}
const otp = tenantEmail({ key: "otp", lang: "en", vars, phoneText: render("otp", "en", vars), landlord: "X", offUrl: null });
ok("code is in the email, not in the subject", otp.text.includes("123456") && !otp.subject.includes("123456"));
const bill = tenantEmail({ key: "bill_due_soon", lang: "en", vars, phoneText: "", lines: [{ label: "Rent", amount: "15,000" }, { label: "Water", detail: "9 units × KSh 150", amount: "1,350" }], landlord: "Sunrise Court", offUrl: "u" });
ok("bill lines and total", bill.html.includes("9 units × KSh 150") && bill.html.includes("KSh 16,650") && bill.text.includes("Water (9 units × KSh 150): KSh 1,350"));
ok("Till wording", tenantEmail({ key: "reminder_t0", lang: "en", vars: { ...vars, pay_method: "till" }, phoneText: "", landlord: "X", offUrl: "u" }).text.includes("Pay to Till 123456."));
ok("no payment details set up: nothing half-written", !/Paybill|Till/.test(tenantEmail({ key: "reminder_t0", lang: "en", vars: { ...vars, paybill: "" }, phoneText: "", landlord: "X", offUrl: "u" }).text));
const evil = tenantEmail({ key: "notice_broadcast", lang: "en", vars: { ...vars, property: 'A"\r\nBcc: x@y.z' }, phoneText: "<script>alert(1)</script>", landlord: 'A"<x@y.z>\r\nBcc: q', offUrl: "u" });
ok("landlord text can't inject HTML", !evil.html.includes("<script>"));
ok("…or headers", !/[\r\n]/.test(evil.from + evil.subject) && evil.from.match(/</g)!.length === 1);
eq("header text", headerText(" a\r\n b "), "a b");
ok("every template is known", tenantKeys.every((k) => k in TEMPLATES));

const secret = "whsec_" + Buffer.from("s3cret").toString("base64"), body = '{"type":"email.bounced"}', ts = String(Math.floor(Date.now() / 1000));
const sign = (t: string) => "v1," + createHmac("sha256", "s3cret").update(`id1.${t}.${body}`).digest("base64");
ok("email report accepted", verifyResend(secret, { id: "id1", ts, sig: sign(ts) }, body));
ok("changed body refused", !verifyResend(secret, { id: "id1", ts, sig: sign(ts) }, body + " "));
ok("old report refused", !verifyResend(secret, { id: "id1", ts: "1700000000", sig: sign("1700000000") }, body));
ok("unsigned report refused", !verifyResend(secret, { id: "id1", ts, sig: null }, body));
ok("WhatsApp report accepted", verifyMeta("k", "sha256=" + createHmac("sha256", "k").update(body).digest("hex"), body));
ok("WhatsApp forged report refused", !verifyMeta("k", "sha256=00", body) && !verifyMeta("k", null, body));
console.log(`tenant email: ${n} passed, 0 failed`);
