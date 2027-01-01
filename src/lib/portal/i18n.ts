/** Tenant portal wording, English and Kiswahili. The Kiswahili needs a native speaker's review ({{SW_REVIEW_DONE}}). */
export type Lang = "en" | "sw";
const en = {
  balance: "Balance", owed: "You owe", credit: "In credit", nothing: "Nothing owed. Thank you!", due: "Next due", payNow: "Pay now with M-Pesa",
  payPhone: "Phone to pay from", payAmount: "Amount (KSh)", payHint: "You’ll get an M-Pesa prompt on this phone. Enter your PIN to pay.",
  orPaybill: "Or pay any time", paybill: "Paybill", till: "Till", account: "Account", receipts: "Receipts", statement: "Statement", download: "Download PDF",
  letter: "Rent history letter", letterText: "A letter showing your tenancy and how you’ve paid over the last 12 months, for a new landlord, bank or employer.", makeLetter: "Create letter",
  problem: "Report a problem", problemTitle: "What’s wrong?", problemText: "Details (optional)", photo: "Photo (optional)", send: "Send",
  notices: "Notices", details: "My details", language: "Language", whatsapp: "Send me messages on WhatsApp", sms: "Send me SMS", email: "Email (optional)", emailOn: "Email me receipts, bills and notices", save: "Save",
  vacate: "Give notice to vacate", vacateText: "Tell your landlord the date you plan to move out.", vacateDate: "Moving-out date", vacateBtn: "Give notice",
  autopay: "Set up auto-pay (M-PESA Ratiba)", autopayText: "Ratiba is an M-PESA standing order: rent leaves your M-PESA on the same day every month, after you approve it once with your PIN.",
  plan: "Payment plan", accept: "Accept plan", signOut: "Sign out", receiptNo: "Receipt", noReceipts: "No receipts yet.", noNotices: "No notices.",
  signInTitle: "Your rent account", signInText: "Enter the phone number your landlord has for you. We’ll send a 6-digit code to the contact details they have: WhatsApp or email.", phone: "Phone number",
  sendCode: "Send code", code: "6-digit code", verify: "Sign in", poweredBy: "Rent account provided by", sending: "Check your phone",
};
const sw: typeof en = {
  balance: "Salio", owed: "Unadaiwa", credit: "Una salio la ziada", nothing: "Huna deni. Asante!", due: "Inayofuata kulipwa", payNow: "Lipa sasa kwa M-Pesa",
  payPhone: "Simu ya kulipia", payAmount: "Kiasi (KSh)", payHint: "Utapokea ombi la M-Pesa kwenye simu hii. Weka PIN yako kulipa.",
  orPaybill: "Au lipa wakati wowote", paybill: "Paybill", till: "Till", account: "Akaunti", receipts: "Risiti", statement: "Taarifa ya akaunti", download: "Pakua PDF",
  letter: "Barua ya historia ya kodi", letterText: "Barua inayoonyesha upangaji wako na jinsi umelipa miezi 12 iliyopita, kwa mwenye nyumba mpya, benki au mwajiri.", makeLetter: "Tengeneza barua",
  problem: "Ripoti tatizo", problemTitle: "Tatizo ni nini?", problemText: "Maelezo (hiari)", photo: "Picha (hiari)", send: "Tuma",
  notices: "Matangazo", details: "Maelezo yangu", language: "Lugha", whatsapp: "Nitumie ujumbe kwa WhatsApp", sms: "Nitumie SMS", email: "Barua pepe (hiari)", emailOn: "Nitumie risiti, bili na matangazo kwa barua pepe", save: "Hifadhi",
  vacate: "Toa notisi ya kuhama", vacateText: "Mwambie mwenye nyumba tarehe unayopanga kuhama.", vacateDate: "Tarehe ya kuhama", vacateBtn: "Toa notisi",
  autopay: "Weka malipo ya kiotomatiki (M-PESA Ratiba)", autopayText: "Ratiba ni agizo la kudumu la M-PESA: kodi inatoka kwenye M-PESA yako siku ileile kila mwezi, baada ya kukubali mara moja kwa PIN yako.",
  plan: "Mpango wa malipo", accept: "Kubali mpango", signOut: "Toka", receiptNo: "Risiti", noReceipts: "Bado hakuna risiti.", noNotices: "Hakuna matangazo.",
  signInTitle: "Akaunti yako ya kodi", signInText: "Weka namba ya simu ambayo mwenye nyumba anayo. Tutakutumia nambari ya tarakimu 6 kwa WhatsApp au barua pepe aliyonayo.", phone: "Namba ya simu",
  sendCode: "Tuma nambari", code: "Nambari ya tarakimu 6", verify: "Ingia", poweredBy: "Akaunti ya kodi inatolewa na", sending: "Angalia simu yako",
};
export const dict = { en, sw };
export const t = (lang: Lang) => dict[lang];
