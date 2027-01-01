import type { TemplateKey } from "@/lib/messages";

/** Tenant emails (pure): a subject per message, the same wording as the other channels, and the bill as a table. */
type Lang = "en" | "sw";
const S: Partial<Record<TemplateKey, Record<Lang, string>>> = {
  welcome: { en: "Your rent account at {property}", sw: "Akaunti yako ya kodi, {property}" },
  portal_link: { en: "Your rent account at {property}", sw: "Akaunti yako ya kodi, {property}" },
  receipt: { en: "Receipt {receipt_no}: KSh {amount} received", sw: "Risiti {receipt_no}: KSh {amount} zimepokelewa" },
  overpayment: { en: "Receipt {receipt_no}: KSh {amount} received", sw: "Risiti {receipt_no}: KSh {amount} zimepokelewa" },
  bill_due_soon: { en: "Your {month} bill for {unit}: KSh {amount}, due {due_date}", sw: "Bili yako ya {month} ya {unit}: KSh {amount}, inatakiwa {due_date}" },
  bill_due_today: { en: "Due today: your {month} bill for {unit}, KSh {amount}", sw: "Inatakiwa leo: bili yako ya {month} ya {unit}, KSh {amount}" },
  reminder_t_minus_3: { en: "Rent for {unit} is due on {due_date}", sw: "Kodi ya {unit} inatakiwa tarehe {due_date}" },
  reminder_t0: { en: "Rent for {unit} is due today", sw: "Kodi ya {unit} inatakiwa leo" },
  reminder_t_plus_3: { en: "Rent for {unit}: KSh {balance} still to pay", sw: "Kodi ya {unit}: KSh {balance} bado haijalipwa" },
  reminder_t_plus_7: { en: "Rent for {unit}: KSh {balance} still to pay", sw: "Kodi ya {unit}: KSh {balance} bado haijalipwa" },
  plan_created: { en: "Your payment plan for {unit}", sw: "Mpango wako wa malipo wa {unit}" },
  notice_broadcast: { en: "Notice from {property}", sw: "Tangazo kutoka {property}" },
  meter_bill: { en: "{meter} reading for {unit}: KSh {amount}", sw: "Kipimo cha {meter} {unit}: KSh {amount}" },
  ticket_update: { en: "Repair request #{ticket_no}: {status}", sw: "Ombi la matengenezo #{ticket_no}: {status}" },
  otp: { en: "Your Rentife sign-in code", sw: "Nambari yako ya kuingia Rentife" },
};
/**
 * Email wording. Phone messages carry the address in the text and say things like "reply" or "tap"; in an email the
 * button carries it. Messages not listed here (notices, credit, sign-in codes) have no address in them and are used as they are.
 * {pay} is how to pay, when the landlord has set it up. The Kiswahili needs the same native review as the other messages.
 */
const BODY: Partial<Record<TemplateKey, Record<Lang, string>>> = {
  welcome: {
    en: "Hi {first_name}, welcome to {property}.{pay}\n\nYour rent account shows your balance, receipts and statement. The button below is your personal link, so please don’t share it.",
    sw: "Habari {first_name}, karibu {property}.{pay}\n\nAkaunti yako ya kodi inaonyesha salio, risiti na taarifa zako. Kitufe hapa chini ni kiungo chako binafsi, tafadhali usikishiriki.",
  },
  portal_link: {
    en: "Your rent account for {unit} shows your balance, receipts and statement. The button below is your personal link, so please don’t share it.",
    sw: "Akaunti yako ya kodi ya {unit} inaonyesha salio, risiti na taarifa zako. Kitufe hapa chini ni kiungo chako binafsi, tafadhali usikishiriki.",
  },
  receipt: { en: "We’ve received KSh {amount} for {unit}. Thank you!\n\nReceipt: {receipt_no}\nBalance: KSh {balance}", sw: "Tumepokea KSh {amount} ya {unit}. Asante!\n\nRisiti: {receipt_no}\nSalio: KSh {balance}" },
  reminder_t_minus_3: { en: "Hi {first_name}, a friendly reminder: rent of KSh {amount} for {unit} is due on {due_date}.{pay}", sw: "Habari {first_name}, ukumbusho wa kirafiki: kodi ya KSh {amount} ya {unit} inatakiwa tarehe {due_date}.{pay}" },
  reminder_t0: { en: "Hi {first_name}, rent of KSh {amount} for {unit} is due today.{pay} Thank you.", sw: "Habari {first_name}, kodi ya KSh {amount} ya {unit} inatakiwa leo.{pay} Asante." },
  reminder_t_plus_3: {
    en: "Hi {first_name}, we haven’t yet received KSh {balance} for {unit}, due {due_date}.{pay}\n\nIf you need a payment plan, contact {manager}.",
    sw: "Habari {first_name}, bado hatujapokea KSh {balance} ya {unit}, iliyotakiwa {due_date}.{pay}\n\nKama unahitaji mpango wa malipo, wasiliana na {manager}.",
  },
  reminder_t_plus_7: {
    en: "Hi {first_name}, rent for {unit} (KSh {balance}) is 7 days overdue. Please pay today, or contact {manager} to agree a plan.{pay}",
    sw: "Habari {first_name}, kodi ya {unit} (KSh {balance}) imechelewa kwa siku 7. Tafadhali lipa leo, au wasiliana na {manager} tukubaliane mpango.{pay}",
  },
  bill_due_soon: { en: "Hi {first_name}, here is your {month} bill for {unit}, due {due_date}.{pay}", sw: "Habari {first_name}, hii ni bili yako ya {month} ya {unit}, inatakiwa {due_date}.{pay}" },
  bill_due_today: { en: "Hi {first_name}, your {month} bill for {unit} is due today.{pay} Thank you.", sw: "Habari {first_name}, bili yako ya {month} ya {unit} inatakiwa leo.{pay} Asante." },
  plan_created: { en: "Your payment plan for {unit}: {instalments}.\n\nOpen your rent account to accept it.", sw: "Mpango wako wa malipo wa {unit}: {instalments}.\n\nFungua akaunti yako ya kodi ili kuukubali." },
  meter_bill: { en: "{meter} reading for {unit}: {reading} ({consumption} units) = KSh {amount}, added to your {period} bill.", sw: "Kipimo cha {meter} {unit}: {reading} (vipimo {consumption}) = KSh {amount}, kimeongezwa kwenye bili ya {period}." },
  ticket_update: { en: "Your repair request #{ticket_no} for {unit} is now: {status}.", sw: "Ombi lako la matengenezo #{ticket_no} la {unit} sasa ni: {status}." },
};
const W = {
  en: { open: "Open my rent account", receipt: "Check this receipt", total: "Total", from: "Sent by Rentife for", off: "Stop these emails", noReply: "Please don’t reply to this email: nobody reads this address.", attached: "Your receipt is attached as a PDF." },
  sw: { open: "Fungua akaunti yangu ya kodi", receipt: "Kagua risiti hii", total: "Jumla", from: "Imetumwa na Rentife kwa niaba ya", off: "Acha kutuma barua pepe hizi", noReply: "Tafadhali usijibu barua pepe hii: hakuna anayesoma anwani hii.", attached: "Risiti yako imeambatishwa kama PDF." },
};
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const fill = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? "");
/** One line, no control characters: safe as a subject or a sender name. */
export const headerText = (s: string, max = 150) => s.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

export type TenantEmail = { from: string; subject: string; html: string; text: string };
export function tenantEmail(i: { key: TemplateKey; lang: Lang; vars: Record<string, string>; phoneText: string; lines?: { label: string; detail?: string; amount: string }[]; landlord: string; attached?: boolean; offUrl: string | null }): TenantEmail {
  const w = W[i.lang], { key } = i;
  const manager = [i.vars.manager_name, i.vars.manager_phone].filter(Boolean).join(", ") || i.landlord;
  const pay = !i.vars.paybill ? "" : i.vars.pay_method === "till"
    ? (i.lang === "sw" ? ` Lipa kwa Till ${i.vars.paybill}.` : ` Pay to Till ${i.vars.paybill}.`)
    : (i.lang === "sw" ? ` Lipa kwa Paybill ${i.vars.paybill}, akaunti ${i.vars.unit_code}.` : ` Pay to Paybill ${i.vars.paybill}, account ${i.vars.unit_code}.`);
  const vars = { ...i.vars, manager, pay };
  const useLines = !!i.lines?.length;
  const link = i.vars.link && key !== "otp" ? `https://${i.vars.link.replace(/^https?:\/\//, "")}` : null;
  const body = BODY[key] ? fill(BODY[key]![i.lang], vars) : i.phoneText;
  const label = key === "receipt" || key === "overpayment" ? w.receipt : w.open;
  const subject = headerText(fill(S[key]?.[i.lang] ?? "{property}", vars)) || "Rentife";
  const rows = useLines ? `<table style="width:100%;border-collapse:collapse;margin:20px 0;font-size:15px">${i.lines!.map((l) => `<tr><td style="padding:10px 0;border-bottom:1px solid #e9e2e8">${esc(l.label)}${l.detail ? `<br><span style="color:#6b5c68;font-size:13px">${esc(l.detail)}</span>` : ""}</td><td style="padding:10px 0;border-bottom:1px solid #e9e2e8;text-align:right;white-space:nowrap">KSh ${esc(l.amount)}</td></tr>`).join("")}<tr><td style="padding:12px 0;font-weight:700">${w.total}</td><td style="padding:12px 0;font-weight:700;text-align:right;white-space:nowrap">KSh ${esc(i.vars.amount ?? "")}</td></tr></table>` : "";
  const html = `<!doctype html><html lang="${i.lang}"><body style="margin:0;background:#f7f5f3;font-family:Helvetica,Arial,sans-serif;color:#1a1219"><div style="max-width:560px;margin:0 auto;padding:24px 16px"><div style="background:#fff;border-radius:16px;padding:28px 24px"><p style="margin:0 0 18px;font-weight:700;color:#35183d">${esc(i.landlord)}</p><p style="margin:0;font-size:16px;line-height:1.6;white-space:pre-line">${esc(body)}</p>${rows}${i.attached ? `<p style="font-size:15px">${w.attached}</p>` : ""}${link ? `<p style="margin:24px 0 0"><a href="${esc(link)}" style="display:inline-block;background:#35183d;color:#fff;text-decoration:none;padding:13px 22px;border-radius:8px;font-weight:600">${label}</a></p>` : ""}</div><p style="font-size:12px;line-height:1.6;color:#6b5c68;padding:0 8px">${w.from} ${esc(i.landlord)}. ${w.noReply}${i.offUrl ? ` <a href="${esc(i.offUrl)}" style="color:#6b5c68">${w.off}</a>.` : ""}</p></div></body></html>`;
  const text = [i.landlord, "", body, ...(useLines ? ["", ...i.lines!.map((l) => `${l.label}${l.detail ? ` (${l.detail})` : ""}: KSh ${l.amount}`), `${w.total}: KSh ${i.vars.amount ?? ""}`] : []), ...(i.attached ? ["", w.attached] : []), ...(link ? ["", `${label}: ${link}`] : []), "", `${w.from} ${i.landlord}. ${w.noReply}`, ...(i.offUrl ? [`${w.off}: ${i.offUrl}`] : [])].join("\n");
  const name = headerText(i.landlord, 60).replace(/["<>@,;:\\]/g, " ").replace(/\s+/g, " ").trim();
  return { from: `"${name ? `${name} via Rentife` : "Rentife"}" <no-reply@rentife.co.ke>`, subject, html, text };
}
