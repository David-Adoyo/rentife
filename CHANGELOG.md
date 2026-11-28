# Changelog

## 0.18.0 · 28 Nov 2026 — Stage 13
- Safer accounts: a “new sign-in” email when your account is used on a new browser or phone, and automatic sign-out after 12 hours without activity.
- A public status page (rentife.co.ke/status) and a help centre with 15 guides.
- Payments keep flowing in bursts: tested at 500 payments a minute with every one receipted within a second.
- Behind the scenes: security headers on every page, privacy requests handled in the admin console, a backup and restore drill, and automatic checks on every change.

## 0.17.0 · 28 Nov 2026 — Stage 12
- Rentife for Android (Expo): landlords see money collected, arrears and the latest payments, review payments Rentife isn’t sure about, send M-Pesa payment requests, and get a notification for every new payment.
- Caretakers do the meter round without signal: readings and photos are kept on the phone and sent automatically when there’s a connection, even after closing the app. They also update repairs (with an “after” photo) and do inspections room by room.
- Fixed: caretakers can now see inspections in their properties (without the tenant’s name).

## 0.16.0 · 28 Nov 2026 — Stage 11
- Plans: free until your first automatically matched payment, then a 30-day free trial; afterwards a monthly invoice for your occupied units. The Plan page shows your trial, invoices and how to pay.
- Reminders when an invoice is due or overdue; 14 days after the due date the account becomes read-only until paid. Tenant payments, receipts and the tenant portal keep working throughout, and paying restores the account at once.
- Card payments by Paystack (switch on with a key), and M-Pesa to Rentife's Paybill once it is set up.
- Admin console for Rentife staff: organisations and plans, settings, tax configuration, feature flags, announcements and webhook replay. Support can view an account only with the owner's time-limited consent.

## 0.15.0 · 28 Nov 2026 — Stage 10
- Owners and agents: commission per owner, expenses with owner approval above a threshold (repair costs added automatically), monthly owner statements as PDF, emailed to owners, with remittance references.
- Owner portal for property owners (including diaspora owners): collection ring, arrears, repairs, statements, approve or decline expenses.
- Reports: collection rate, arrears ageing, occupancy, income by property, punctuality, utilities and maintenance costs, each exportable as CSV.
- Tax centre: monthly rental income figure from the configured rate, due dates and countdown, band check, commercial rent separate, CSV export, mark as filed, and reminders before the due date. Information only, not tax advice.

## 0.14.0 · 28 Nov 2026 — Stage 9
- Water and electricity: tariffs, meter rounds on the caretaker's phone (works without signal), photo reading, spike checks, and one-click billing. Tenants get an SMS and see the meter photo in their portal.
- Maintenance board: tickets from tenants, caretakers and staff; assign to team or vendors; costs; an "after" photo to close; tenants confirm or reopen.
- Move-in and move-out inspections with photos, compared side by side; deposit ledger with deductions linked to inspection items.
- Public listing pages for vacant units with WhatsApp sharing. Caretaker home shows today's repairs, meters and inspections.

## 0.13.0 · 28 Nov 2026 — Stage 8
- Tenant portal at rentife.co.ke/p: open from the SMS link or sign in with a phone code. Balance, Pay now (M-Pesa prompt), receipts, statement, rent history letter with a check code, report a problem with a photo, notices, language and WhatsApp choice, give notice to vacate, accept a payment plan, set up auto-pay. English and Kiswahili; works on small phones, slow networks and without JavaScript.
- Landlords can send every tenant their portal link (with unit code and how to pay) and request a payment by M-Pesa prompt from the tenant page.

## 0.12.0 · 28 Nov 2026 — Stage 7
- Automatic rent reminders 3 days before, on the day, and 3 and 7 days late (you choose), plus alerts and 14/30-day summaries to you. They stop the moment a tenant pays.
- Quiet hours, no messages on Sunday mornings or public holidays; English or Kiswahili per tenant; WhatsApp with SMS fallback.
- Notices to a building or all tenants (respectful-language check), payment plans that pause reminders, "Send reminder now" (once a day), and a log of every message with its delivery status and cost.
- SMS receipts go out straight after a payment is matched. Sending switches on when Rentife's Africa's Talking and WhatsApp accounts are connected.

## 0.11.0 · 28 Nov 2026 — Stage 6
- Payments: connect your own M-Pesa Paybill or Till (Daraja keys stored encrypted), test the connection and register payment notifications in a few clicks.
- Every payment is matched automatically when Rentife is sure (unit code, the tenant's phone, a phone it has learned, a typo, the payer's name, the amount), with a receipt issued within a second. 92% matched automatically in testing, none wrongly.
- Review queue for the rest: best guesses with reasons, assign, split between units, or "not ours"; keyboard shortcuts 1/2/3, S, N, →. Rentife learns the phone for next time.
- Receipts as PDF with a QR code to a public check page; SMS receipts are ready and start sending once Africa's Talking is connected (Stage 7).
- Live payment feed with filters, payment detail (what M-Pesa sent, where the money went), CSV export, owner-only reversals, and statement import (M-PESA or bank CSV/Excel) as a fallback.

## 0.10.0 · 28 Nov 2026 — Stage 5
- Billing: rent and recurring charges (service charge, garbage, security, parking) are created every night, 5 days before each tenant’s due day. Safe to re-run: nothing is ever charged twice.
- Part months: tenants who move in or out mid-month pay only for their days (to the nearest shilling). Quarterly rent supported. Rent changes can be scheduled from a future month.
- Invoices (INV-2026-000001…) and tenant statements with a running balance, both as PDFs with M-Pesa payment details.
- One-off charges, credit notes, waivers and owner-only write-offs, each with a reason. Nothing is edited or deleted.
- New Billing page and tenant page; tenants list shows what each tenant owes. Caretakers never see money.
- Proven: 32 engine tests, 84 database security checks, and a six-month, 58-tenancy simulation that reconciles to the cent.

## 0.9.0 · 28 Nov 2026 — Stage 4
- Seven-step onboarding wizard, saved after every step: about you, first property, units and tenants, how tenants pay, tell your tenants, reminders, go live.
- Import units and tenants from Excel or CSV (template provided): live error highlighting, inline fixes, all-or-nothing import. 60 units in about 2 seconds.
- Photo-of-register import with Claude (switched off until an Anthropic API key is added; 20 photos per day per organisation).
- Bilingual "How to pay rent" A4 notice PDF per building, with every unit code.
- Payment method (Paybill, Till, bank Paybill or none yet) and reminder style saved for Stages 6–7.

## 0.8.0 · 28 Nov 2026 — Stage 3
- Landlord app at /app: sign-up, sign-in, email sign-in links, mandatory two-step sign-in for owners and managers.
- Organisations, five roles with property scopes, invitations by email, property owners (agency mode).
- Properties, units with automatic M-Pesa unit codes and alternative codes, tenants, move-in and move-out.
- Append-only activity log; RLS on every table with 51 automated isolation checks.

## 0.7.2 · 28 Nov 2026
- Site served at rentife.co.ke (www redirects); canonical URLs, sitemap and Supabase login links use the new domain.

## 0.7.1 · 27 Nov 2026
- Login emails via Resend from no-reply@rentife.co.ke with branded templates. Domain verified 28 Nov 2026; test sign-in email delivered.

## 0.7.0 · 27 Nov 2026
- Moved to a dedicated Supabase project "Rentife" with queues, private storage buckets, scheduled jobs, vault and Auth configured; server functions pinned to Dublin.

## 0.6.0 · 26 Nov 2026
- Staff admin at /admin: invite-only accounts, password plus authenticator sign-in, leads dashboard with status, notes, search, call and WhatsApp buttons, CSV export and an audit log.

## 0.5.0 · 26 Nov 2026
- Header links open their own pages (no drop-down menus); new For landlords page.
- Home page trimmed to hero, carousel, audiences, how it works, pricing at a glance and the final call to action. Before/after, demo panel, calculator and FAQ moved to For landlords.

## 0.4.0 · 26 Nov 2026
- Real prices: Starter KSh 80, Growth KSh 60, Agency KSh 40 per occupied unit per month, set from competitor research. Calculator now shows the real monthly cost.

## 0.3.1 · 25 Nov 2026
- Home page carousel now shows rental properties across Nairobi (Kasarani, Ruaka, Rongai, Kilimani, South B, Westlands) with a location label on each slide.

## 0.3.0 · 25 Nov 2026
- Booking leads are saved to Supabase through an insert-only database login; spam honeypot added.

## 0.2.0 · 25 Nov 2026
- People photography across the home page and page heroes, generated in Figma and graded to the brand palette.
- Mobile hero keeps the landlady visible beside the phone; captions mask the decorative arcs.

## 0.1.0 · 25 Nov 2026
- Marketing website: home, how it works, for agents, for diaspora owners, pricing, security, book a setup, legal placeholders, 404.
- Logo assets and favicons generated from the supplied logo.
- Cost-of-chasing calculator; book-a-setup form with validation.
