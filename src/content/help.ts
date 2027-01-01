/**
 * Help centre articles (masterplan Stage 13). Plain English, describing Rentife as built. No invented contacts,
 * prices or legal statements: support details come from site placeholders, plan figures from the pricing page.
 * Kiswahili versions need a native speaker ({{SW_REVIEW_DONE}}) before they are added.
 */
export type Block = { p: string } | { steps: string[] } | { tip: string };
export type Article = { slug: string; title: string; summary: string; group: string; body: Block[] };

export const GROUPS = ["Getting started", "Payments", "Reminders and tenants", "Utilities, repairs and inspections", "Owners, reports and tax", "Your account"] as const;

export const ARTICLES: Article[] = [
  {
    slug: "getting-started", group: "Getting started", title: "Set up Rentife",
    summary: "Add your properties and tenants, connect M-Pesa and invite your caretaker.",
    body: [
      { p: "Sign up, confirm your email and turn on two-step sign-in. The set-up guide on your Home page then takes you through seven short steps." },
      { steps: [
        "Add each property. Rentife suggests a three-letter prefix (for example SUN for Sunrise Court) used in every unit code.",
        "Add the units. Each gets a unit code such as SUN-A3: this is the account number tenants type when they pay.",
        "Add tenants one by one or import your existing list from Excel or CSV, then move each into their unit with the rent and due day.",
        "Connect your M-Pesa Paybill or Till (see “Connect your Paybill or Till”).",
        "Choose your reminder schedule and send each tenant their unit code and portal link.",
        "Invite your caretaker, manager or accountant from Team.",
      ] },
      { tip: "Rent always goes straight to your own Paybill, Till or bank account. Rentife only reads the payment confirmations." },
    ],
  },
  {
    slug: "connect-mpesa", group: "Payments", title: "Connect your Paybill or Till",
    summary: "Your Daraja keys, a connection test and payment notifications in a few clicks.",
    body: [
      { p: "Rentife reads payments to your own number through Safaricom’s Daraja service. You need a Daraja account linked to your Paybill or Till." },
      { steps: [
        "In Payments → Connect M-Pesa, choose Paybill or Till and type the number.",
        "Paste your consumer key and consumer secret from the Daraja portal. To send M-Pesa prompts (“Pay now” and “Request payment”), also add your Lipa na M-Pesa passkey.",
        "Press “Test the connection”. Rentife checks the keys with Safaricom.",
        "Press “Register payment notifications”. From then on Safaricom tells Rentife about every payment within seconds.",
      ] },
      { p: "Your keys are stored encrypted and can’t be shown again, even to Rentife staff. If you change them in Daraja, save the new ones here." },
      { tip: "No Daraja yet? You can import an M-PESA statement (CSV or Excel) from Payments → Import statement, and Rentife matches those payments the same way." },
    ],
  },
  {
    slug: "how-tenants-pay", group: "Payments", title: "How tenants should pay",
    summary: "The unit code is the account number. Rentife copes with typos and missing codes.",
    body: [
      { p: "Tenants pay your Paybill with their unit code as the account number (for example SUN-A3), or pay your Till directly. Every reminder and portal page shows the right details." },
      { p: "If a tenant types the code wrongly or not at all, Rentife looks at the phone number (including numbers it has learned), the payer’s name and the amount owed. When it is sure, the payment is matched and receipted at once. When it isn’t, the payment waits in the review queue for you." },
    ],
  },
  {
    slug: "review-queue", group: "Payments", title: "When Rentife isn’t sure who paid",
    summary: "Use the review queue: Rentife’s best guesses with the reasons, then assign, split or mark as not ours.",
    body: [
      { steps: [
        "Open Payments → Review (or the Review tab in the Android app).",
        "Each payment shows up to three guesses with a confidence bar and the reasons, such as “Phone matches” or “Amount equals the KSh 15,000 owed”.",
        "Choose who paid and assign it. The tenant gets a receipt and Rentife remembers that phone number next time.",
        "A payment that covers two units can be split. A payment that isn’t for any of your tenants can be marked “Not ours”: arrange the refund with the payer.",
      ] },
      { tip: "On a computer, use the keys 1, 2 and 3 to pick a guess, S to split, N for not ours and → to skip." },
    ],
  },
  {
    slug: "receipts", group: "Payments", title: "Receipts and how tenants check them",
    summary: "Every matched payment gets a numbered receipt with a QR code.",
    body: [
      { p: "Receipts are created the moment a payment is matched emailed to the tenant with a PDF, and kept in their portal. WhatsApp is coming soon. Each receipt has a QR code and a check code; anyone can confirm it is genuine on Rentife’s check page." },
      { p: "Payments and receipts are never edited or deleted. If a payment was a mistake, the owner can reverse it: the receipt is cancelled and the tenant’s balance goes back as it was, with the reversal visible in the statement." },
    ],
  },
  {
    slug: "reminders", group: "Reminders and tenants", title: "Rent reminders",
    summary: "Set a polite reminder schedule that stops once a tenant pays.",
    body: [
      { p: "Reminders go by email to every tenant with an email address. WhatsApp is coming soon. Choose when in Messages → Reminder schedule: for example 3 days before, on the due day, and 3 and 7 days late. Each message includes the amount, the unit code and how to pay, in English or Kiswahili as the tenant prefers." },
      { p: "Rentife never sends reminders during quiet hours (21:00–07:00), on Sunday mornings or on public holidays, and stops as soon as the balance is cleared. Tenants on a payment plan get no reminders while the plan is on track." },
      { p: "Use “Send reminder now” on a tenant’s page for a one-off (once a day at most). Every message, with its status, is in Messages. Tenants we can’t reach are listed there too, with a button to copy the message or open it in your own WhatsApp." },
    ],
  },
  {
    slug: "tenant-portal", group: "Reminders and tenants", title: "The tenant portal",
    summary: "What tenants can do from their personal link, with no app to install.",
    body: [
      { p: "Each tenant has a private link. Press “Send portal link” on the tenant’s page to email it. No email address? Find them under “Couldn’t reach” in Messages and send the link yourself. Tenants can also sign in with their phone number and a code sent to their email. The portal works on small phones and slow networks, in English and Kiswahili." },
      { steps: [
        "See their balance and pay with an M-Pesa prompt (Pay now), or set up auto-pay.",
        "Download receipts, their statement and a rent history letter that anyone can check.",
        "Report a problem with a photo and follow the repair.",
        "Read notices, give notice to vacate and accept a payment plan you offer.",
      ] },
    ],
  },
  {
    slug: "meter-round", group: "Utilities, repairs and inspections", title: "Meter readings and water or electricity bills",
    summary: "Read meters on the caretaker’s phone, even without signal, and bill in one click.",
    body: [
      { p: "Set a tariff for each property and meter type in Utilities. Then the caretaker opens the meter round (on the web or in the Android app), goes from unit to unit and types each meter’s reading. Rentife shows last month’s reading and the units used before it is saved." },
      { p: "In the Android app the round works without signal: readings are kept on the phone and sent automatically when there is a connection, even if the app was closed. A reading that is much higher than usual is flagged for you to check." },
      { p: "When you confirm a reading it becomes a charge due with the next rent, and the tenant can see the previous and current readings in their portal." },
    ],
  },
  {
    slug: "repairs-inspections", group: "Utilities, repairs and inspections", title: "Repairs and inspections",
    summary: "From a tenant’s report to a closed repair with an “after” photo; move-in and move-out inspections.",
    body: [
      { p: "Repairs come from tenants (portal), caretakers and staff. Assign them to your team or a vendor and record the cost; costs become expenses on the owner statement. Closing a repair needs an “after” photo, and the tenant can confirm or reopen it within 72 hours." },
      { p: "Inspections go room by room with a condition, a note and photos for each item. At move-out Rentife shows the move-in condition beside each item, and deposit deductions are linked to the items." },
    ],
  },
  {
    slug: "owner-statements", group: "Owners, reports and tax", title: "Owner statements and commission",
    summary: "For agents and managers: monthly statements per owner, with commission and expenses.",
    body: [
      { p: "Add each property owner with your commission (a percentage and, if you like, a fixed fee per occupied unit). Each month Rentife prepares a statement: rent received, minus commission and approved expenses. Expenses above your approval threshold wait for the owner, who approves or declines them in their owner portal." },
      { p: "Statements are emailed as PDFs on your statement day. Once you record the remittance reference, the statement is final." },
    ],
  },
  {
    slug: "tax-centre", group: "Owners, reports and tax", title: "The tax centre",
    summary: "Your monthly rental income figure and due date. Information only, not tax advice.",
    body: [
      { p: "The tax centre adds up residential rent received each month and applies the rate and due date Rentife holds in its tax settings, with reminders before the due date. You file on iTax yourself and can record the reference here. Commercial units are shown separately." },
      { tip: "Rates and bands change. Rentife’s figures are a guide; check with a tax adviser or KRA before filing." },
    ],
  },
  {
    slug: "mobile-app", group: "Your account", title: "The Rentife app for Android",
    summary: "Payments and the review queue for landlords; meter rounds, repairs and inspections for caretakers.",
    body: [
      { p: "Sign in with your Rentife email and password (and your two-step code if you use one). Landlords and managers see money collected, arrears and the latest payments, review uncertain payments, send M-Pesa payment requests and can turn on a notification for every new payment (More → Notifications)." },
      { p: "Caretakers see today’s work, do the meter round without signal, update repairs with an “after” photo and complete inspections. Caretakers never see rent amounts or payments." },
    ],
  },
  {
    slug: "account-security", group: "Your account", title: "Two-step sign-in and keeping your account safe",
    summary: "Why owners and managers need a code, new-sign-in emails and automatic sign-out.",
    body: [
      { p: "Owners and managers must use two-step sign-in (an authenticator app). Rentife emails you when your account is signed in to from a new browser or phone, and signs you out of the web app after 12 hours without activity." },
      { p: "Every important action (payments, tenancies, team and settings changes) is recorded in Activity, and that record can’t be edited." },
    ],
  },
  {
    slug: "plans-and-billing", group: "Your account", title: "Your Rentife plan",
    summary: "Free until your first matched payment, then a 30-day free trial, then a monthly invoice.",
    body: [
      { p: "Rentife is free until it matches your first payment automatically. That starts a 30-day free trial; after it, Rentife sends a monthly invoice for your occupied units at the price on the Pricing page. Pay by card or as shown on the invoice." },
      { p: "If an invoice stays unpaid well past its due date, your account becomes read-only until it is paid. Tenant payments, receipts and the tenant portal keep working throughout, and paying restores everything at once." },
      { p: "Refer a landlord, get a month free: your Plan page has a referral link to copy or share on WhatsApp. When a business you refer pays its first Rentife invoice, your next full monthly invoice is free. The Plan page shows each referral and when its free month is used." },
    ],
  },
  {
    slug: "privacy-requests", group: "Your account", title: "Your tenants’ data and privacy requests",
    summary: "You decide what happens to tenant data; Rentife processes it for you.",
    body: [
      { p: "Under the Kenya Data Protection Act, 2019, you are responsible for your tenants’ personal data and Rentife processes it on your behalf. Rentife keeps only what it needs: no full ID numbers, and payer phone numbers are shown with only the last three digits." },
      { p: "If a tenant asks for a copy of their data, a correction or deletion, correct details yourself on the tenant’s page, and contact Rentife support for a copy or deletion. Rent, payment and receipt records are kept because the law requires financial records." },
    ],
  },
];

export const article = (slug: string) => ARTICLES.find((a) => a.slug === slug);
