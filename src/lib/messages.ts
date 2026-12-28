/**
 * Tenant message templates, copied verbatim from masterplan §12 (EN + SW).
 * Sending starts in Stage 7; onboarding uses these for previews. The Kiswahili must be reviewed by a
 * native speaker before launch ({{SW_REVIEW_DONE}}).
 */
export const TEMPLATES = {
  welcome: {
    en: "Hi {first_name}, welcome to {property}. Pay rent via Paybill {paybill}, Account {unit_code}. Your receipts and statement: {link}",
    sw: "Habari {first_name}, karibu {property}. Lipa kodi kupitia Paybill {paybill}, Akaunti {unit_code}. Risiti na taarifa zako: {link}",
  },
  reminder_t_minus_3: {
    en: "Hi {first_name}, a friendly reminder: rent of KSh {amount} for {unit} is due on {due_date}. Paybill {paybill}, Acc {unit_code} or tap {link}",
    sw: "Habari {first_name}, ukumbusho wa kirafiki: kodi ya KSh {amount} ya {unit} inatakiwa tarehe {due_date}. Paybill {paybill}, Akaunti {unit_code} au bofya {link}",
  },
  reminder_t0: {
    en: "Hi {first_name}, rent of KSh {amount} for {unit} is due today. Pay in one tap: {link}. Thank you.",
    sw: "Habari {first_name}, kodi ya KSh {amount} ya {unit} inatakiwa leo. Lipa kwa mguso mmoja: {link}. Asante.",
  },
  reminder_t_plus_3: {
    en: "Hi {first_name}, we haven't yet received KSh {balance} for {unit}, due {due_date}. Please pay via {link}, or reply if you need a payment plan.",
    sw: "Habari {first_name}, bado hatujapokea KSh {balance} ya {unit}, iliyotakiwa {due_date}. Tafadhali lipa kupitia {link}, au jibu kama unahitaji mpango wa malipo.",
  },
  reminder_t_plus_7: {
    en: "Hi {first_name}, rent for {unit} (KSh {balance}) is 7 days overdue. Please pay today via {link} or call {manager_name} on {manager_phone} to agree a plan.",
    sw: "Habari {first_name}, kodi ya {unit} (KSh {balance}) imechelewa kwa siku 7. Tafadhali lipa leo kupitia {link} au piga simu kwa {manager_name} {manager_phone} tukubaliane mpango.",
  },
  // Itemised monthly bill (rent + utilities + fixed charges), sent instead of the plain reminder before and on the due date.
  bill_due_soon: {
    en: "Hi {first_name}, your {month} bill for {unit}: {bill}. Total KSh {amount}, due {due_date}. Paybill {paybill}, Acc {unit_code} or tap {link}",
    sw: "Habari {first_name}, bili yako ya {month} ya {unit}: {bill}. Jumla KSh {amount}, inatakiwa {due_date}. Paybill {paybill}, Akaunti {unit_code} au bofya {link}",
  },
  bill_due_today: {
    en: "Hi {first_name}, your {month} bill for {unit} is due today: {bill}. Total KSh {amount}. Pay in one tap: {link}. Thank you.",
    sw: "Habari {first_name}, bili yako ya {month} ya {unit} inatakiwa leo: {bill}. Jumla KSh {amount}. Lipa kwa mguso mmoja: {link}. Asante.",
  },
  receipt: {
    en: "Received KSh {amount} for {unit}. Receipt {receipt_no}. Balance: KSh {balance}. Thank you! {link}",
    sw: "Tumepokea KSh {amount} ya {unit}. Risiti {receipt_no}. Salio: KSh {balance}. Asante! {link}",
  },
  overpayment: {
    en: "Received KSh {amount} for {unit}. KSh {credit} has been kept as credit for your next rent. Receipt {receipt_no}.",
    sw: "Tumepokea KSh {amount} ya {unit}. KSh {credit} imehifadhiwa kama salio la kodi ijayo. Risiti {receipt_no}.",
  },
  plan_created: {
    en: "{property}: your payment plan for {unit}: {instalments}. Accept here: {link}",
    sw: "{property}: mpango wako wa malipo wa {unit}: {instalments}. Kubali hapa: {link}",
  },
  notice_broadcast: {
    en: "{property} notice: {message}",
    sw: "Tangazo la {property}: {message}",
  },
  landlord_t_plus_7_alert: {
    en: "{count} tenants are 7+ days overdue (KSh {total}). Review: {link}",
    sw: "{count} tenants are 7+ days overdue (KSh {total}). Review: {link}",
  },
  meter_bill: {
    en: "{unit} {meter} reading: {reading} ({consumption} units) = KSh {amount}, added to your {period} bill. Details: {link}",
    sw: "Kipimo cha {meter} {unit}: {reading} (vipimo {consumption}) = KSh {amount}, kimeongezwa kwenye bili ya {period}. Picha: {link}",
  },
  ticket_update: {
    en: "Your repair request #{ticket_no} for {unit} is now: {status}. {link}",
    sw: "Ombi lako la matengenezo #{ticket_no} la {unit} sasa ni: {status}. {link}",
  },
  tax_due: {
    en: "Your rental income tax figure for {period} is KSh {tax}. Due {due_date}. Details: {link} (not tax advice)",
    sw: "Your rental income tax figure for {period} is KSh {tax}. Due {due_date}. Details: {link} (not tax advice)",
  },
  // Rentife's own subscription reminders to the landlord (new copy, English only until the Kiswahili review).
  sub_due: {
    en: "Rentife: invoice {number} for KSh {amount} is due today. Pay at {link}. Thank you.",
    sw: "Rentife: invoice {number} for KSh {amount} is due today. Pay at {link}. Thank you.",
  },
  sub_overdue: {
    en: "Rentife: invoice {number} for KSh {amount} is overdue. Your account becomes read-only on {date} if unpaid. Tenant payments are never affected. {link}",
    sw: "Rentife: invoice {number} for KSh {amount} is overdue. Your account becomes read-only on {date} if unpaid. Tenant payments are never affected. {link}",
  },
  sub_read_only: {
    en: "Rentife: your account is read-only until invoice {number} (KSh {amount}) is paid. Tenant payments and receipts continue. {link}",
    sw: "Rentife: your account is read-only until invoice {number} (KSh {amount}) is paid. Tenant payments and receipts continue. {link}",
  },
  // Landlord-only summaries at T+14 and T+30 (§7.5). Not in the §12 catalogue: same wording as the T+7 alert.
  landlord_overdue_summary: {
    en: "{count} tenants are {days}+ days overdue (KSh {total}). Review: {link}",
    sw: "{count} tenants are {days}+ days overdue (KSh {total}). Review: {link}",
  },
  // Tenant portal sign-in (Stage 8). New copy: needs the same native Kiswahili review.
  portal_link: {
    en: "{property}: your rent account for {unit} (balance, receipts, statement): {link}",
    sw: "{property}: akaunti yako ya kodi ya {unit} (salio, risiti, taarifa): {link}",
  },
  otp: {
    en: "Your Rentife code is {code}. It expires in 10 minutes. Don't share it.",
    sw: "Nambari yako ya Rentife ni {code}. Itaisha baada ya dakika 10. Usiishiriki.",
  },
} as const;

export type TemplateKey = keyof typeof TEMPLATES;
export const render = (key: TemplateKey, lang: "en" | "sw", vars: Record<string, string>) =>
  TEMPLATES[key][lang].replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? `{${k}}`);

export const REMINDER_STEPS: { offset: number; key: TemplateKey; label: string }[] = [
  { offset: -3, key: "reminder_t_minus_3", label: "3 days before" },
  { offset: 0, key: "reminder_t0", label: "On the due date" },
  { offset: 3, key: "reminder_t_plus_3", label: "3 days late" },
  { offset: 7, key: "reminder_t_plus_7", label: "7 days late" },
];

/** Tone presets choose which reminders go out. Every message stays polite (masterplan §4.7). */
export const TONES = {
  gentle: { label: "Gentle", text: "A reminder before and on the due date only.", offsets: [-3, 0] },
  standard: { label: "Standard", text: "Before, on the day, and two follow-ups if rent is late.", offsets: [-3, 0, 3, 7] },
  firm: { label: "Firm but respectful", text: "On the day and promptly after, with your contact for a payment plan.", offsets: [0, 3, 7] },
} as const;
export type Tone = keyof typeof TONES;
