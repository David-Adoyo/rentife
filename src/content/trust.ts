/**
 * Plain-language promises shared by the homepage and the security page.
 * Rule: say only what Rentife does today. Rentife tracks and reconciles payments;
 * it never guarantees that tenants pay.
 */
export const scopeDoes = [
  "Matches each M-Pesa payment to the right tenant and unit, and asks you about the ones it isn\u2019t sure of",
  "Issues a numbered receipt as soon as a payment is matched, which the tenant can see in their portal",
  "Prepares polite reminders on your schedule, and stops them once a tenant pays (SMS and WhatsApp sending is coming soon)",
  "Shows who has paid, who owes what and for how long, in real time",
  "Prepares owner statements and an estimate of your monthly rental income tax",
];

export const scopeDoesnt = [
  "Guarantee that tenants pay, or pay on time",
  "Hold, advance or move your rent: it goes straight to your account",
  "Chase, threaten, penalise or evict tenants on your behalf",
  "Give tax or legal advice, or file returns with KRA for you",
];

export const protectedPlain = [
  {
    who: "For landlords",
    points: [
      "Your rent never passes through Rentife, so there is no balance with us that could be lost, frozen or delayed.",
      "A password alone can\u2019t open an owner or manager account: signing in also needs the code from your phone.",
      "Records can\u2019t be quietly changed. Every correction is a new entry that shows who made it and when.",
    ],
  },
  {
    who: "For tenants",
    points: [
      "Tenants pay the way they already do, into your Paybill or Till. Rentife never sees their M-Pesa PIN.",
      "Every payment gets a numbered receipt that anyone can check, so there\u2019s proof if a payment is ever disputed.",
      "Rentife keeps only what\u2019s needed: phone numbers are partly hidden on screen and full ID numbers are never stored.",
    ],
  },
];
