/**
 * Rentife's legal documents: Terms of Service, Privacy Notice and Data Processing Agreement.
 * They work together: the DPA and the Privacy Notice form part of the Terms, and clause 1.3 of the Terms
 * decides which wins if they conflict. Drafted for Kenyan law: the Data Protection Act, 2019 and its 2021
 * Regulations, the Consumer Protection Act, 2012, the Kenya Information and Communications Act and the
 * Tax Procedures Act, 2015. Material changes need 30 days' notice to existing customers (Terms clause 18).
 */
export const LEGAL_VERSION = "2.2";
export const LEGAL_EFFECTIVE = "29 December 2026";
export const CONTACT = { support: "support@rentife.co.ke", info: "info@rentife.co.ke" } as const;

export type LBlock = { p: string } | { ul: string[] };
export type LSection = { h: string; blocks: LBlock[] };
export type LegalDoc = { slug: "terms" | "privacy" | "dpa"; title: string; description: string; summary: string[]; sections: LSection[] };

const WHO = "Rentife (“Rentife”, “we”, “us”, “our”), the provider of the Rentife rent collection and property management service at rentife.co.ke";
const WHO_DPA = "Rentife, the provider of the Rentife service at rentife.co.ke (the “Processor”)";

export const SUBPROCESSORS: { name: string; purpose: string; location: string; when: string }[] = [
  { name: "Supabase, Inc.", purpose: "Database, sign-in and file storage (photos, PDFs)", location: "European Union (Ireland)", when: "Always" },
  { name: "Vercel, Inc.", purpose: "Hosting of the website, app and API", location: "European Union (Dublin, Ireland), with a global delivery network", when: "Always" },
  { name: "Resend, Inc.", purpose: "Sending emails (sign-in links and codes, receipts, bills, reminders, notices, statements, alerts)", location: "United States", when: "Always" },
  { name: "Africa’s Talking Ltd", purpose: "Sending SMS receipts, reminders and codes", location: "Kenya", when: "When SMS is switched on" },
  { name: "Meta Platforms (WhatsApp Business Platform)", purpose: "Sending WhatsApp messages to tenants who chose WhatsApp", location: "Global", when: "When WhatsApp is switched on" },
  { name: "Anthropic, PBC", purpose: "Reading photos of tenant registers the customer chooses to import; data is not used to train models", location: "United States", when: "When the customer uses photo import" },
  { name: "650 Industries, Inc. (Expo)", purpose: "Delivering push notifications to the Rentife Android app", location: "United States", when: "When a user turns on notifications" },
];

export const DOCS: LegalDoc[] = [
  /* ───────────────────────────── TERMS OF SERVICE ───────────────────────────── */
  {
    slug: "terms",
    title: "Terms of Service",
    description: "The binding agreement between Rentife and the landlords, agents and property managers who use it: the service, fees, data, liability and ending it.",
    summary: [
      "These Terms are a binding agreement between Rentife and you, the landlord, agent, property manager or organisation using Rentife.",
      "Rent always goes straight from your tenants to your own Paybill, Till or bank account. Rentife never receives, holds or moves it, and does not guarantee that any tenant pays.",
      "You own your data. Rentife processes your tenants’ data only on your instructions, under the Data Processing Agreement.",
      "Rentife is free until your first payment is matched automatically. After a free trial you pay a monthly fee per occupied unit, with 30 days’ notice of any price change.",
      "Either side can end the agreement. You keep read-only access for 30 days to export your records.",
    ],
    sections: [
      { h: "1. The agreement", blocks: [
        { p: `1.1 These Terms of Service (the “Terms”) are a legally binding agreement between ${WHO}, and the person or organisation that creates a Rentife account or uses the Rentife service (“you”, the “Customer”).` },
        { p: "1.2 You accept these Terms when you tick the box to accept them, create an account or use the Service, whichever happens first. Acceptance by electronic means is valid and binding under the Kenya Information and Communications Act. If you accept for an organisation (for example a company, partnership, family trust or letting agency), you confirm that you are authorised to bind it, and “you” means that organisation. You must be at least 18 years old." },
        { p: "1.3 The Data Processing Agreement (rentife.co.ke/legal/dpa) and the Privacy Notice (rentife.co.ke/legal/privacy) form part of these Terms. If they conflict, the Data Processing Agreement prevails on the processing of personal data; otherwise these Terms prevail, then the Privacy Notice." },
        { p: "1.4 Our full legal name, registration details and registered address are available on request from info@rentife.co.ke." },
      ] },
      { h: "2. Definitions", blocks: [
        { ul: [
          "“Service” means the Rentife website, web application, tenant portal, owner portal, Android app, APIs, messaging and related support.",
          "“Customer Data” means all information you or your Team Members put into the Service or that the Service receives for you, including tenant details, payment notifications, charges, meter readings, photos and documents.",
          "“Tenant” means a person who rents or occupies a unit you manage, and includes guarantors and occupants whose details you record.",
          "“Team Member” means anyone you invite to your account, in any role (owner, manager, accountant, caretaker or property owner).",
          "“Occupied Unit” means a unit with an active tenancy, or a tenancy under notice, on the invoice date.",
          "“Data Protection Act” means the Kenya Data Protection Act, 2019 and the regulations made under it.",
          "“Business day” means a day other than a Saturday, Sunday or public holiday in Kenya.",
        ] },
      ] },
      { h: "3. The Service", blocks: [
        { p: "3.1 Rentife helps you record and reconcile rent and run rental property. It receives M-Pesa payment notifications for your own Paybill or Till, matches payments to tenants, issues receipts, sends reminders and messages, keeps tenant statements and records, and provides utilities billing, maintenance, inspections, deposits, owner statements, reports, a tax estimate and a tenant portal, as described on our website from time to time." },
        { p: "3.2 Rentife is a software service. It is not a bank, a payment service provider, a money remitter, a debt collector, an estate agent, a law firm or a tax adviser. In particular:" },
        { ul: [
          "Rentife never receives, holds or transfers rent or any other money owed to you. Payments go directly from Tenants to your own account with Safaricom or your bank.",
          "Rentife automates the recording, matching, receipting and reminding around rent. It does not and cannot make a Tenant pay, and it does not guarantee that any rent will be collected.",
          "The tax centre gives an estimate calculated only from rent recorded in your Rentife account and the rates we publish. It is not tax advice, cannot see your other income or expenses, and does not file anything with the Kenya Revenue Authority. You remain responsible for your tax returns and payments.",
          "Message templates, reminders and notices are tools. You decide what to send and remain responsible for complying with landlord and tenant law.",
        ] },
        { p: "3.3 Meter readings are typed by you or your Team Members, and a reading must be confirmed in the Service before it is billed. Tenant details read from a photo of a register you import are produced by automated image reading and may be wrong; you must check them before importing them." },
        { p: "3.4 We may improve and change the Service. We will not remove a core feature you rely on (rent recording, matching, receipts, statements or data export) without at least 30 days’ notice." },
      ] },
      { h: "4. Your account and its security", blocks: [
        { ul: [
          "Give accurate account details and keep them up to date.",
          "Owners and managers must use two-step sign-in. Keep passwords and authenticator devices secure and do not share sign-ins.",
          "You are responsible for what your Team Members do in your account and for giving each of them the right role. Remove people who no longer work with you.",
          "Tell us without delay at support@rentife.co.ke if you suspect unauthorised access to your account. We may require identity checks before restoring access.",
        ] },
      ] },
      { h: "5. M-Pesa, Safaricom and other third-party services", blocks: [
        { p: "5.1 To record payments automatically you connect your own Paybill or Till through Safaricom’s Daraja service. Your relationship with Safaricom is governed by your agreement with Safaricom. You authorise Rentife to use the Daraja credentials you provide to receive payment notifications for your number, check your connection and, when you or a Tenant asks, send M-Pesa payment prompts (STK Push) and set up standing orders on your behalf." },
        { p: "5.2 Your Daraja credentials are stored encrypted and used only for these purposes. Rentife is not responsible for the availability of M-Pesa, Daraja, banks, mobile networks, SMS, email or WhatsApp services, but we will tell you about disruptions we know of and help you recover payment notifications that were missed." },
      ] },
      { h: "6. Your responsibilities", blocks: [
        { ul: [
          "Use the Service only for lawful management of property you own or are authorised to manage, and in line with the laws that apply to your tenancies, including where relevant the Rent Restriction Act, the Landlord and Tenant (Shops, Hotels and Catering Establishments) Act, the Distress for Rent Act and the Land Act, 2012.",
          "Collect and enter Tenant information lawfully, tell Tenants how their information is used (you may link to our Privacy Notice) and obtain any consent the law requires, including for WhatsApp messages.",
          "Make sure the rents, deposits, service charges, utility rates and penalties you set up are agreed with your Tenants and lawful.",
          "Communicate respectfully. Do not use the Service to harass, threaten or shame anyone, to contact third parties (such as employers or relatives) about a Tenant’s debt, to send marketing messages to Tenants without their consent, or to send messages during quiet hours you have set.",
          "Do not try to break, overload, reverse-engineer or gain unauthorised access to the Service or other customers’ data, and do not upload malicious code. Such conduct may also be an offence under the Computer Misuse and Cybercrimes Act, 2018.",
          "Keep your own copies of documents you are legally required to keep, in addition to the records in Rentife.",
        ] },
      ] },
      { h: "7. Tenants, property owners and the portals", blocks: [
        { p: "7.1 Tenants can view their statements, receipts and bills, make payment requests and report repairs through the tenant portal, free of charge. Property owners you invite can view their own properties through the owner portal. Rentife provides these portals on your behalf." },
        { p: "7.2 Rentife is not a party to your tenancy agreements or your agreements with property owners and has no landlord, agent or tenant relationship with anyone. Disputes about rent, deposits, charges or repairs are between you and the Tenant or owner concerned. Rentife will provide copies of the relevant records from your account on your request." },
      ] },
      { h: "8. Fees and payment", blocks: [
        { p: "8.1 Prices are published at rentife.co.ke/pricing. They are charged per Occupied Unit per month, in Kenya shillings, subject to the monthly minimum shown there. The rate for your portfolio’s size band applies to all your Occupied Units; vacant units are free. Portfolios above the largest published band are priced by written quotation." },
        { p: "8.2 Published prices exclude VAT. Where Rentife is registered for VAT, VAT at the rate in force is added and shown on the invoice." },
        { ul: [
          "Your account is free until Rentife first matches one of your payments automatically. That starts a free trial (currently 30 days).",
          "After the trial we invoice you monthly, in advance, for the Occupied Units on the invoice date. The first invoice after the trial covers only the remaining days of that month, charged by the day. Units that become occupied or vacant during a month are reflected on the next invoice. Invoices are payable within 7 days by the methods shown on the invoice.",
          "If an invoice is unpaid after its due date we will remind you. If it remains unpaid 14 days after the due date, your account becomes read-only until it is paid: you can see and export your data, and payment recording, receipts and the tenant portal keep working, but you cannot make changes. Paying restores full access at once.",
          "We may change prices with at least 30 days’ written notice. A new price applies from your first invoice after the notice period. If you do not accept it, you may end the agreement before it applies. Customers who joined on earlier pricing keep that pricing until we give such notice.",
          "Fees already paid are not refundable, except where these Terms or Kenyan law say otherwise or where we end the agreement without cause, in which case we refund fees paid for the period after termination.",
          "If you dispute an invoice, tell us in writing within 14 days of receiving it. Undisputed amounts remain payable.",
        ] },
        { p: "8.3 Referrals. Each account has a referral link. If a business that has never had a Rentife account signs up through your link and pays its first Rentife invoice, you receive one free month: your next full monthly invoice is credited in full. The credit applies to full monthly invoices only (not a shortened first invoice), one per referred business, has no cash value and cannot be transferred, refunded or exchanged. A business you already belong to, or that you control, cannot be referred. We may cancel credits obtained through misuse and may change or end the referral programme with 30 days’ written notice; credits already earned will still be applied." },
      ] },
      { h: "9. Our commitments to you", blocks: [
        { ul: [
          "We will provide the Service with reasonable skill and care, and in line with its description.",
          "We will protect Customer Data with the technical and organisational measures in the Data Processing Agreement, and process Tenant data only on your instructions.",
          "We aim to keep the Service available at all times, with a target of 99.9% for payment notifications. Planned maintenance will be scheduled outside the first five days of the month where possible and announced in advance. Live status is at rentife.co.ke/status.",
          "We will answer support requests sent to support@rentife.co.ke and give priority to anything that stops payments being recorded.",
          "We will never sell Customer Data, use it for advertising, or contact your Tenants for our own marketing.",
        ] },
      ] },
      { h: "10. Your data and records", blocks: [
        { p: "10.1 You own Customer Data. You grant Rentife a limited, non-exclusive licence to host, copy, process and display it only to provide, secure and support the Service for you, and as the Data Processing Agreement allows." },
        { p: "10.2 You can export your records (including payments, receipts, statements and reports) at any time in common formats such as CSV and PDF. Payment, receipt and ledger records cannot be edited or deleted; corrections are made with visible adjustments so that your records stay reliable." },
        { p: "10.3 Receipts and statements are generated electronically from the records in your account. Rentife will, on request, provide a certificate describing how a record was produced, for use as evidence of an electronic record." },
        { p: "10.4 We may use aggregated information that does not identify you, your Tenants or any person (for example the share of payments matched automatically across all customers) to run and improve the Service." },
      ] },
      { h: "11. Intellectual property", blocks: [
        { p: "Rentife and its licensors own the Service, including its software, design, brand and content. Subject to these Terms and payment of fees, we grant you a non-exclusive, non-transferable right to use the Service for your own property management during the agreement. You may not resell or sublicense the Service except to property owners and Team Members through the roles the Service provides. If you send us suggestions, we may use them without obligation to you." },
      ] },
      { h: "12. Confidentiality", blocks: [
        { p: "Each party will keep confidential the other’s non-public information received under this agreement (for Rentife, including Customer Data; for you, including non-public information about the Service and our security), use it only for this agreement, and disclose it only to people who need it and are bound by similar duties, or where the law or a court requires. These duties continue for five years after the agreement ends, and indefinitely for personal data and security information." },
      ] },
      { h: "13. Warranties and disclaimers", blocks: [
        { p: "13.1 Each party confirms that it has the authority to enter into this agreement. You confirm that you have the right to provide Customer Data to us for processing." },
        { p: "13.2 Automatic matching is designed to match a payment only when it is sure and to ask you otherwise, but it relies on the information in each payment. Review payments in the review queue and tell us promptly about any payment you believe was matched wrongly; we will help you correct it. Except as stated in these Terms and to the extent the law allows, the Service is provided without other warranties, including that it will be error-free or uninterrupted." },
      ] },
      { h: "14. Liability", blocks: [
        { p: "14.1 Nothing in these Terms limits liability for death or personal injury caused by negligence, for fraud, or for anything that cannot be limited under Kenyan law, including the Consumer Protection Act, 2012 where it applies." },
        { p: "14.2 Subject to clause 14.1, neither party is liable to the other for loss of profits, revenue, business or goodwill, or for indirect or consequential loss. Each party’s total liability under this agreement in any 12 months is limited to the greater of the fees paid and payable by you to Rentife in those 12 months and KSh 100,000. This limit does not apply to your obligation to pay fees, or to either party’s liability under clause 15 (indemnities)." },
        { p: "14.3 Because Rentife never holds rent, Rentife is not liable for rent that a Tenant did not pay, paid to the wrong number or account, or that was delayed by Safaricom or a bank, nor for decisions you make on the basis of the tax estimate." },
      ] },
      { h: "15. Indemnities", blocks: [
        { p: "You will indemnify Rentife against third-party claims arising from Customer Data you had no right to provide, or from messages, charges or notices you sent through the Service in breach of the law or these Terms. Rentife will indemnify you against third-party claims that your authorised use of the Service infringes their intellectual property rights. The indemnified party must notify the other promptly, let it control the defence and settlement, and give reasonable help." },
      ] },
      { h: "16. Suspension", blocks: [
        { p: "We may suspend access to all or part of your account, with notice where practical, if needed to protect the Service or others from a security threat, if your account is used unlawfully or in serious breach of clause 6, or as described in clause 8 for unpaid invoices. We will restore access as soon as the reason is resolved. Payment recording for your number keeps working during a suspension unless keeping it running would itself be unlawful." },
      ] },
      { h: "17. Ending the agreement", blocks: [
        { ul: [
          "You may end this agreement at any time by closing your account or emailing support@rentife.co.ke. Fees for the current month remain payable.",
          "We may end it on 30 days’ written notice for any reason, or at once by notice if you materially breach these Terms and do not remedy the breach within 14 days of being asked to.",
          "When the agreement ends we will disconnect your M-Pesa notifications and stop sending messages. For 30 days you can still sign in to export your data in read-only mode. After that we delete or anonymise Customer Data as set out in the Data Processing Agreement, except records we must keep by law.",
          "Clauses that by their nature should continue (including 10, 12, 14, 15, 17, 19 and 20) survive the end of the agreement.",
        ] },
      ] },
      { h: "18. Changes to these Terms", blocks: [
        { p: "We may update these Terms to reflect changes to the Service or the law. We will give at least 30 days’ notice of material changes by email and in the app. If you do not agree, you may end the agreement before the change takes effect; otherwise the updated Terms apply from that date. Changes required by law may take effect sooner. Each version is numbered and dated at the top of this page, and we record which version you accepted." },
      ] },
      { h: "19. Law and disputes", blocks: [
        { p: "19.1 These Terms are governed by the laws of Kenya." },
        { p: "19.2 If a dispute arises, either party may give written notice of it, and the parties will try in good faith to resolve it by discussion between senior representatives within 30 days. If that fails, either party may refer it to mediation in Nairobi with a mediator agreed by the parties or, failing agreement, appointed by the Nairobi Centre for International Arbitration. If it is not resolved within 30 days of the mediator’s appointment, either party may take it to the courts of Kenya, including the Small Claims Court where the claim is within its limits, which will have exclusive jurisdiction." },
        { p: "19.3 Either party may seek urgent relief from a court at any time. Nothing in this clause limits a consumer’s rights under the Consumer Protection Act, 2012." },
      ] },
      { h: "20. General", blocks: [
        { ul: [
          "Entire agreement: these Terms, the Data Processing Agreement and the Privacy Notice are the whole agreement between us about the Service and replace any earlier understanding. Any quotation we sign for a portfolio above the published bands forms part of them.",
          "Assignment: you may transfer this agreement only with our written consent. We may transfer it to a company that takes over the Service on the same terms, and will tell you if we do.",
          "Force majeure: neither party is liable for delay or failure caused by events beyond its reasonable control, including failures of Safaricom, banks, mobile networks, the internet or power, fire, flood, civil unrest or government action. Your obligation to pay fees for the Service you received is not excused.",
          "Notices: we send notices to the email address on your account; you send them to support@rentife.co.ke. A notice is received when sent, unless the sender is told it was not delivered.",
          "Relationship: the parties are independent contractors. Nothing in these Terms creates a partnership, agency or employment relationship.",
          "Third parties: no one other than you and Rentife may enforce these Terms.",
          "Severability and waiver: if any part of these Terms is found unenforceable, the rest continues. A delay in enforcing a right is not a waiver of it.",
          "Language: these Terms are written in English. If we provide a translation, the English version prevails.",
        ] },
      ] },
      { h: "21. Contact", blocks: [
        { p: "Support and notices: support@rentife.co.ke. General enquiries: info@rentife.co.ke. Phone and WhatsApp: +254 706 277 598." },
      ] },
    ],
  },

  /* ───────────────────────────── PRIVACY NOTICE ───────────────────────────── */
  {
    slug: "privacy",
    title: "Privacy Notice",
    description: "How Rentife collects, uses, shares and protects personal data under Kenya’s Data Protection Act, 2019, for landlords, agents, tenants and visitors.",
    summary: [
      "For landlords, agents, property owners and their teams, Rentife is the data controller of your account data.",
      "For tenants, your landlord or agent is the data controller and Rentife processes your data for them.",
      "We collect only what the service needs, never store full ID numbers, and show payer phone numbers only partly.",
      "We never sell personal data or use it for advertising.",
      "You can ask for a copy of your data, correct it, object, or ask for it to be deleted where the law allows. Email support@rentife.co.ke.",
    ],
    sections: [
      { h: "1. Who we are", blocks: [
        { p: `This notice is published by ${WHO}. It explains how we handle personal data in line with the Data Protection Act, 2019 and the Data Protection (General) Regulations, 2021.` },
        { p: "For any privacy question or request, email support@rentife.co.ke with the subject “Privacy”. For general enquiries, email info@rentife.co.ke. You can also call or WhatsApp us on +254 706 277 598." },
      ] },
      { h: "2. Our two roles", blocks: [
        { ul: [
          "Data controller: for people who use Rentife to manage property (landlords, agents, property managers, property owners and their team members), for visitors to rentife.co.ke, and for people who ask us for a setup or support. We decide why and how this data is used.",
          "Data processor: for tenants, guarantors and occupants. Their landlord or agent (our customer) is the controller and decides how their data is used. We process it only on the customer’s instructions, under our Data Processing Agreement.",
        ] },
        { p: "If you are a tenant, please contact your landlord or agent first about your data. If you contact us, we will pass your request to them without delay and help them answer it." },
      ] },
      { h: "3. What we collect", blocks: [
        { ul: [
          "Account data: name, email address, phone number, role, organisation, password (stored only as a secure hash) and two-step sign-in settings.",
          "Property data entered by customers: properties, units, rents, charges, owners, commission terms, repairs, inspections, meter readings and photos.",
          "Tenant data entered by customers or tenants: name, phone numbers, optional email, the last four digits of an ID number (never the full number), guarantor name and phone, language and message preferences, tenancy details, balances and statements, repair requests and photos.",
          "Payment notification data from M-Pesa or bank statements: transaction reference, amount, date, the account number typed, and the payer’s name and phone number. We store the phone number as a one-way hash for matching and keep only its last three digits for display.",
          "Messages: the SMS, WhatsApp and email messages sent through Rentife, with delivery status.",
          "Security and device data: sign-in times, a random device identifier (stored hashed) and a description of the browser or app (for example “Chrome on Android”) so we can warn you about new sign-ins. We do not store IP addresses with device records.",
          "Billing data for Rentife subscriptions: invoices and payment references. If you pay by card, the card is handled by our payment provider; we never see or store full card numbers.",
          "Website data: details you send us in a setup request (name, phone, email and portfolio size) and, only if analytics is switched on, how visitors use our website (Google Analytics, with advertising features turned off).",
        ] },
      ] },
      { h: "4. Why we use it and our lawful basis", blocks: [
        { ul: [
          "To provide the service under our contract with customers: accounts, rent recording, matching, receipts, reminders, statements, reports and support (performance of a contract; and, for tenant data, on the customer’s instructions).",
          "To keep accounts and payments secure: two-step sign-in, new-sign-in alerts, audit logs and fraud prevention (legitimate interests and compliance with legal obligations).",
          "To bill for Rentife subscriptions and keep financial records (performance of a contract and compliance with the Tax Procedures Act, 2015).",
          "To answer setup requests and support questions (legitimate interests, or steps taken at your request before a contract).",
          "To send tenants WhatsApp messages only where they have agreed, and email or SMS where they have not opted out (consent and the customer’s instructions).",
          "To send customers service announcements, and occasional product news that they can stop at any time with one click or reply (legitimate interests, in line with section 37 of the Act).",
          "To improve the service using aggregated information that does not identify anyone (legitimate interests).",
        ] },
        { p: "Rentife suggests which tenant a payment belongs to, and can read tenant details from a photo of a register a customer imports. When it is not sure, a person decides, and imported details are checked by a person before they are saved. No decision with legal or similarly significant effects on anyone is made by automated means alone." },
      ] },
      { h: "5. Who we share it with", blocks: [
        { p: "We never sell personal data. We share it only:" },
        { ul: [
          "Within the customer’s account, with team members according to their role (caretakers, for example, never see rent or payments), and with tenants and property owners through their portals, limited to their own records.",
          "With our service providers listed in Annex 1 of the Data Processing Agreement (hosting, database, email, SMS, WhatsApp, push notifications and register import), who may use it only to provide their service to us.",
          "With Safaricom, when a customer connects M-Pesa or sends a payment prompt. Safaricom acts under its own agreement with the customer and its own privacy notice.",
          "With our payment provider, when a customer pays a Rentife invoice by card.",
          "With authorities, regulators or courts where the law requires, or where needed to protect the rights, safety or property of others.",
          "With a buyer of the Rentife business, under the same protections, if that ever happens. We will tell customers first.",
        ] },
      ] },
      { h: "6. Where your data is stored", blocks: [
        { p: "Our database and files are stored in the European Union (Ireland), and the service is hosted in Dublin, Ireland. Some providers (for example email, push notifications and register import) are in the United States. When data leaves Kenya we follow sections 48 to 50 of the Act: we transfer only what each provider needs, and rely on contractual commitments from each provider to protect the data to a standard at least equivalent to Kenyan law. You can ask us for details of these safeguards." },
      ] },
      { h: "7. How long we keep it", blocks: [
        { ul: [
          "Account and property data: while the account is open, and for up to 12 months after it closes so the customer can return or settle any dispute, unless the customer asks us to delete it sooner.",
          "Payment, receipt, invoice and ledger records: for five years after the end of the year they relate to, as the Tax Procedures Act, 2015 requires, and then deleted or anonymised.",
          "Tenant data: as instructed by the landlord or agent. When a former tenant asks for deletion and owes nothing, personal details are erased while the financial records the law requires are kept.",
          "Security records (sign-in alerts, audit logs): for as long as needed to protect accounts, and no longer than the account’s financial records.",
          "Setup requests from people who do not become customers: up to 12 months.",
        ] },
      ] },
      { h: "8. How we protect it", blocks: [
        { p: "Measures include encryption in transit (HTTPS with strict transport security), encrypted storage of M-Pesa credentials, separation of each organisation’s data at database level, role-based access, two-step sign-in for owners and managers, automatic sign-out after inactivity, alerts for new sign-ins, private file storage with links that expire after 10 minutes, append-only audit logs, and financial records that cannot be rewritten." },
        { p: "If a personal data breach occurs that is likely to put people at real risk, we will notify the Data Commissioner within 72 hours of becoming aware of it and, where required, the people affected, as section 43 of the Act requires. For tenant data, we notify the landlord or agent within 48 hours so that they can do the same." },
      ] },
      { h: "9. Your rights", blocks: [
        { p: "Under the Data Protection Act you have the right to:" },
        { ul: [
          "be informed about how your personal data is used;",
          "access the personal data held about you;",
          "object to the processing of your personal data, including for direct marketing;",
          "have false or misleading data corrected;",
          "have false, misleading or unlawfully processed data deleted, subject to records we must keep by law;",
          "ask us to restrict processing while a question about accuracy or lawfulness is resolved;",
          "receive your data in a structured, commonly used format and have it sent to another controller;",
          "not be subject to a decision based solely on automated processing that significantly affects you;",
          "withdraw consent at any time, where processing relies on consent, without affecting earlier processing.",
        ] },
        { p: "To use these rights, email support@rentife.co.ke. We may need to confirm your identity first. We will respond within the periods set by the Data Protection (General) Regulations, 2021, and there is no charge. If you are a tenant, we will work with your landlord or agent to answer." },
        { p: "If you are not satisfied, you may complain to the Office of the Data Protection Commissioner (www.odpc.go.ke)." },
      ] },
      { h: "10. Cookies", blocks: [
        { p: "We use essential cookies to keep you signed in, protect your account (including a device identifier for new-sign-in alerts) and remember choices such as language. These are needed for the service to work. Analytics cookies are used only if we switch on Google Analytics, with advertising features turned off. We do not use advertising cookies." },
      ] },
      { h: "11. Children", blocks: [
        { p: "Rentife is for adults managing or renting property. We do not knowingly collect data from children under 18, except where a landlord records an occupant as part of a tenancy. In that case the landlord, as controller, is responsible for obtaining the consent of a parent or guardian as section 33 of the Act requires." },
      ] },
      { h: "12. Changes to this notice", blocks: [
        { p: "We will update this notice when our practices change and show the version and date at the top. If changes are significant, we will tell customers by email and in the app before they take effect." },
      ] },
    ],
  },

  /* ─────────────────────────── DATA PROCESSING AGREEMENT ─────────────────────────── */
  {
    slug: "dpa",
    title: "Data Processing Agreement",
    description: "The binding agreement under which Rentife processes tenants’ personal data for landlords and agents, as required by section 42 of Kenya’s Data Protection Act, 2019.",
    summary: [
      "This agreement forms part of the Terms of Service and binds both the customer and Rentife.",
      "The customer (landlord, agent or property manager) is the data controller of tenant data; Rentife is the processor.",
      "Rentife processes tenant data only on the customer’s instructions, keeps it confidential and secure, and tells the customer about any breach within 48 hours.",
      "Rentife uses only the sub-processors listed here, and gives 30 days’ notice before adding one.",
      "At the end of the service, Rentife returns and then deletes the data, except records the law requires to be kept.",
    ],
    sections: [
      { h: "1. Parties and how this agreement applies", blocks: [
        { p: `This Data Processing Agreement (“DPA”) is between the Customer named in the Rentife account (the “Controller”) and ${WHO_DPA}.` },
        { p: "It forms part of, and is accepted with, the Rentife Terms of Service, and applies whenever Rentife processes Customer Personal Data. It is intended to meet the requirements of the Data Protection Act, 2019 (the “Act”), in particular sections 41 to 43, and the Data Protection (General) Regulations, 2021. Words defined in the Act have the same meaning here." },
        { p: "If this DPA conflicts with the Terms of Service on the processing of personal data, this DPA prevails. This DPA is governed by the laws of Kenya, and disputes under it are resolved as set out in the Terms of Service." },
      ] },
      { h: "2. Roles", blocks: [
        { p: "The Controller decides why and how Customer Personal Data is processed. The Processor processes it on the Controller’s behalf. “Customer Personal Data” means personal data about tenants, guarantors, occupants, property owners, vendors and other individuals that the Controller or its Team Members enter into Rentife, or that Rentife receives for the Controller (including M-Pesa payment notifications)." },
        { p: "For its own customers’ account and billing data, Rentife acts as an independent controller under its Privacy Notice, and this DPA does not apply to that data." },
      ] },
      { h: "3. Details of the processing", blocks: [
        { ul: [
          "Subject matter and purpose: providing the Rentife service to the Controller: recording and matching rent payments, receipts, reminders and messages, tenant statements and portal, utilities, maintenance, inspections, deposits, owner statements, reports and related support.",
          "Duration: the term of the Terms of Service, plus the return and deletion period in clause 11.",
          "Nature of the processing: collection, recording, storage, organisation, matching, retrieval, use, disclosure to tenants and owners through the service, transmission of messages, automated reading of photos the Controller uploads, and deletion.",
          "Data subjects: tenants and prospective tenants, guarantors and occupants, property owners, vendors and contractors, and the Controller’s Team Members.",
          "Categories of data: names, phone numbers, email addresses, the last four digits of identity numbers, tenancy details, rents, charges, balances and payments, payer names and hashed phone numbers from payment notifications, message content and delivery status, repair descriptions and photos, inspection notes and photos, meter readings and photos.",
          "Sensitive personal data: none is required. The Controller must not enter sensitive personal data (such as health information) or full identity numbers into free-text fields or photos.",
        ] },
      ] },
      { h: "4. The Controller’s obligations", blocks: [
        { ul: [
          "Have a lawful basis under the Act for the processing it instructs, and give data subjects the information section 29 of the Act requires (it may refer them to Rentife’s Privacy Notice).",
          "Obtain any consent required, including for WhatsApp messages and for the data of children, and respect a tenant’s choice to stop receiving messages.",
          "Make sure Customer Personal Data is accurate and limited to what is needed, and give Team Members only the access they need.",
          "Give lawful instructions only. The Controller’s use and configuration of the service, the Terms of Service and this DPA are its complete instructions; further instructions must be in writing and consistent with the service.",
          "Hold any registration with the Office of the Data Protection Commissioner that the Act requires of it as a controller.",
        ] },
      ] },
      { h: "5. The Processor’s obligations", blocks: [
        { p: "Rentife will:" },
        { ul: [
          "process Customer Personal Data only on the Controller’s documented instructions, including for transfers outside Kenya, unless the law requires otherwise (in which case Rentife will tell the Controller first, unless the law forbids it);",
          "tell the Controller promptly if it believes an instruction breaches the Act;",
          "ensure that everyone it authorises to process Customer Personal Data is bound by confidentiality and accesses it only as needed for the service or support;",
          "implement and maintain the technical and organisational measures in Annex 2, appropriate to the risk, in line with section 41 of the Act;",
          "not sell Customer Personal Data, use it for advertising, or use it for any purpose of its own other than operating, securing and improving the service with aggregated data that identifies no one;",
          "assist the Controller, taking into account the nature of the processing, to meet its obligations under the Act, including data protection impact assessments under section 31 and consultations with the Data Commissioner.",
        ] },
      ] },
      { h: "6. Data subject requests", blocks: [
        { p: "If Rentife receives a request from a data subject about Customer Personal Data, it will pass it to the Controller without undue delay, and within 3 business days, and will not answer it except on the Controller’s instructions. Rentife will help the Controller respond to requests to access, correct, delete, restrict, port or object to processing, including by providing an export of a data subject’s data and by erasing personal details where lawful, through the service or its support team." },
      ] },
      { h: "7. Personal data breaches", blocks: [
        { p: "Rentife will notify the Controller without undue delay, and in any event within 48 hours, after becoming aware of a personal data breach affecting Customer Personal Data, as section 43(2) of the Act requires, so that the Controller can meet its duty to notify the Data Commissioner within 72 hours. The notice will describe, as far as then known, the nature of the breach, the categories and approximate number of data subjects and records concerned, the likely consequences and the measures taken or proposed. Rentife will take reasonable steps to contain and remedy the breach, keep the Controller informed and keep a record of the breach. Rentife will not notify data subjects or the Data Commissioner on the Controller’s behalf without its agreement, unless the law requires it." },
      ] },
      { h: "8. Sub-processors", blocks: [
        { p: "The Controller gives Rentife general written authorisation to use sub-processors. The sub-processors in use at the date of this DPA are listed in Annex 1 and are approved. Rentife will:" },
        { ul: [
          "impose on each sub-processor, by written contract, data protection obligations that protect Customer Personal Data at least as well as this DPA;",
          "remain responsible to the Controller for its sub-processors’ performance;",
          "give at least 30 days’ notice (by email and on this page) before adding or replacing a sub-processor. The Controller may object on reasonable data protection grounds within that period; if the parties cannot resolve the objection, the Controller may end the affected service and receive a refund of fees paid for the period after termination.",
        ] },
        { p: "Safaricom PLC is not a sub-processor: when the Controller connects its Paybill or Till, Safaricom acts under its own agreement with the Controller." },
      ] },
      { h: "9. Transfers outside Kenya", blocks: [
        { p: "Customer Personal Data is stored in the European Union (Ireland), and some sub-processors operate in the United States, as listed in Annex 1. The Controller instructs Rentife to make these transfers. Rentife will transfer only the data each sub-processor needs and will ensure appropriate safeguards are in place, as sections 48 to 50 of the Act require, including contractual commitments to protect the data. Rentife will provide information about these safeguards on request." },
      ] },
      { h: "10. Audits and information", blocks: [
        { p: "Rentife will make available the information reasonably necessary to show compliance with this DPA and section 42 of the Act, including a written description of its security measures and answers to reasonable security questionnaires. Where that is not enough, or where the Data Commissioner requires it, the Controller (or an independent auditor bound by confidentiality) may audit Rentife once a year, on at least 30 days’ notice, during business hours, without disrupting the service or exposing other customers’ data, at the Controller’s cost." },
      ] },
      { h: "11. Return and deletion", blocks: [
        { p: "When the Terms of Service end, the Controller may export its data for 30 days in read-only mode. After that, Rentife will delete or irreversibly anonymise Customer Personal Data within 90 days, including from backups as they expire, except where Kenyan law requires it to be kept (for example financial records, which are kept for five years under the Tax Procedures Act, 2015 and then deleted). Rentife will confirm deletion in writing on request." },
      ] },
      { h: "12. Liability and term", blocks: [
        { p: "Each party’s liability under this DPA is subject to the liability terms of the Terms of Service, except where the Act does not allow it to be limited. This DPA continues for as long as Rentife processes Customer Personal Data, and survives the end of the Terms of Service until clause 11 has been completed." },
      ] },
      { h: "Annex 1: Approved sub-processors", blocks: [
        { ul: SUBPROCESSORS.map((s) => `${s.name}: ${s.purpose}. Location: ${s.location}. Used: ${s.when}.`) },
      ] },
      { h: "Annex 2: Technical and organisational security measures", blocks: [
        { ul: [
          "Access control: every customer organisation’s data is isolated by database row-level security; access within an organisation is limited by role (caretakers cannot see rent or payments).",
          "Authentication: two-step sign-in is required for owners and managers; new-sign-in email alerts; automatic sign-out after 12 hours without activity; rate-limited one-time codes for tenants.",
          "Staff access: Rentife staff use a separate admin console with its own sign-in and two-step verification. Viewing a customer’s data requires the customer’s time-limited consent, and every staff action is logged.",
          "Encryption: all traffic uses HTTPS with strict transport security; M-Pesa (Daraja) credentials are stored encrypted and never returned to the browser.",
          "Data minimisation: full identity numbers are never stored; payer phone numbers are stored as one-way hashes with only the last three digits shown.",
          "Integrity: payment, receipt and ledger records cannot be edited or deleted; corrections are visible adjustments; an append-only audit log records important actions.",
          "Files: photos and documents are kept in private storage and shown only through links that expire after 10 minutes, after access is checked.",
          "Resilience: monitoring of payment processing and scheduled jobs with a public status page; retry and replay of payment notifications; documented backup and restore procedures tested at least quarterly.",
          "Testing: automated tests of access rules and payment logic run before changes are released.",
          "People: confidentiality obligations for everyone with access to customer data, and access granted only as needed.",
        ] },
      ] },
    ],
  },
];

export const legalDoc = (slug: string) => DOCS.find((d) => d.slug === slug);
