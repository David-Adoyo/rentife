# Decisions

## D-001 · Brand colours come from the logo, not masterplan §8.2
The masterplan specified emerald and gold. The supplied logo is plum and pink, so the tokens are sampled from it:
plum `#4A2052` (primary), pink `#E94098` (accent: decorative, large text, on dark only, 3.3:1 on cream),
pink-700 `#B0236C` for pink text on light backgrounds (5.7:1, WCAG AA). Status colours are unchanged from §8.2.

## D-002 · Layout follows the structure of mastercard.com/us
Requested by the owner. We reuse the section pattern only (floating pill nav with mega menus, rounded hero panel,
split headline, stadium story carousel, zig-zag oval tiles joined by arcs, raised container with outlined
stadium cards, large media panel, dark four-column footer). No Mastercard copy, imagery, logos or code is used.

## D-003 · One typeface: DM Sans
Matches the geometric logo wordmark and the all-sans look of the reference layout. Playfair Display (§8.3) is not used.

## D-004 · AI-generated people, illustrated product scenes
People photos (hero, oval tiles, stadium cards, page heroes) were generated in Figma AI
(file "Rentife — Website People") at the owner's request. They show fictional Kenyan people, not real
individuals; wardrobe and setting match each section (landlords, agents, caretakers, tenants, diaspora
owners). The home carousel shows generated rental properties typical of Nairobi areas instead. Web copies are WebP in `public/people/`; full-size PNG masters stay in Figma and out of git.
Product scenes (receipts, ring, feed) remain HTML illustrations with fictional demo data until real
app screenshots exist. Swap in licensed or commissioned photography ({{PHOTO_SOURCE}}) if preferred.

## D-005 · Booking leads live in a `rentife` schema inside the MedTRANS Supabase project
The Supabase organisation is on the free plan, whose two active projects are both in use. With the
owner's agreement, Rentife leads are stored in `rentife.leads` inside the MedTRANS project, walled off:
row-level security is on, `anon`/`authenticated` have no grants, and the website connects as
`rentife_writer`, a login that can only INSERT into that one table (no reads, no other schemas).
Schema in `db/001_leads.sql`. The connection string is a sensitive Vercel env var (`DATABASE_URL`).
Move to a dedicated Rentife project when one is available.

## D-006 · Prices set from competitor research
At the owner's request, the `{{PLAN_*}}`/`{{PRICE_PER_UNIT}}` placeholders were replaced with real prices:
Starter KSh 80/unit (1–30 units, min 800), Growth KSh 60/unit (31–100, min 2,400), Agency KSh 40/unit
(101+ or any agent, min 6,000), per occupied unit per month, excl. VAT. Logic lives in `src/content/pricing.ts`;
research and reasoning in `docs/pricing-research.md`.

## D-007 · Staff admin for leads at /admin
A small staff area ahead of the masterplan's Stage 11 admin console. Email + password (scrypt) and a
mandatory authenticator code (TOTP, secret encrypted with AES-256-GCM). Accounts are created only by
one-time invite links (24 h, stored as SHA-256). Five failed attempts lock the account for 15 minutes.
Sessions are signed, HttpOnly, SameSite=Strict cookies scoped to /admin (12 h) and can be revoked
everywhere by bumping `session_version`. The app connects as `rentife_admin_app`, which can read leads,
update only `status` and `notes`, and append to `rentife.audit_log`. Schema in `db/002_admin.sql`.

## D-008 · Dedicated Supabase project "Rentife" (supersedes D-005)
At the owner's request MedTRANS was paused to free a free-plan slot, and Rentife moved to its own project
(eu-west-1, Ireland). Leads, admin accounts and the audit log were copied across intact. Migrations in
`db/000`–`003` rebuild everything: extensions (pg_cron, pgmq, pg_net, vault, postgis, pg_trgm, citext),
queues `payments_ingest`, `messages_outbox`, `pdf_render`, private buckets `meter-photos`,
`inspection-photos`, `documents`, `pdfs`, `imports`, and a nightly invite clean-up job. Auth is set to the
live site, 12-character passwords and authenticator MFA; phone sign-in stays off until an Africa's Talking
SMS hook exists. Vercel functions run in dub1 next to the database.
Free-plan limits still apply (no backups, pauses after ~7 days idle, 500 MB) — upgrade to Pro before real rent data.

## D-009 · Resend for Supabase Auth email
Login emails go through Resend SMTP (eu-west-1) from no-reply@rentife.co.ke, with a Resend key limited
to sending from rentife.co.ke. Branded UK-English templates in `emails/build.py`; DNS in `docs/email.md`.

## D-010 · Stage 3 data access: Supabase Auth + RLS as the single source of permissions
The landlord app talks to Postgres as the signed-in user (Supabase JWT), so Row Level Security in
`db/004_core.sql` decides every read and write; the UI only hides what a role can't do. Child rows
reference `(id, org_id)` of their parents, so cross-organisation links are impossible by construction.
Two-step sign-in is enforced in the database: owner/manager memberships require JWT `aal = aal2`.
Caretakers read units only through `unit_board`, which hides rent amounts. Invitations are accepted by
an explicit click (email scanners can't accept them). `db/tests/rls.sql` holds 51 checks; it runs in a
rolled-back transaction. Phone (SMS) sign-in waits for the Africa's Talking account.

## D-011 · Stage 4 onboarding and register import
- Wizard: 7 steps (masterplan §11), progress saved on `organisations.onboarding_step` and resumable.
  Phone verification by SMS code and Daraja "Test connection" wait for Africa's Talking / Daraja (Stages 6–7);
  the wizard records the Paybill/Till now and says so plainly. Welcome SMS and reminders are previewed, not sent.
- Import: one rules module (`src/lib/register.ts`) runs in the browser for live highlighting and on the server
  before saving; `import_register()` is SECURITY INVOKER (RLS applies) and atomic (all rows or none).
  Unit codes are now unique per organisation.
- Photo import: Claude Opus 5.5 with structured outputs (`betaZodOutputFormat`) and server-side refusal
  fallbacks (`fallbacks: "default"`); off unless `ANTHROPIC_API_KEY` is set (and `AI_REGISTER_IMPORT` isn't "off");
  capped at 20 photos per organisation per day (`use_ai_quota`). Photos are shrunk in the browser first.
- Notice PDF: @react-pdf/renderer, unbundled with pdfkit's fonts traced into the function.
- Security fix: `app.has_role()` returned NULL for non-members, which a PL/pgSQL `IF NOT` treated as allowed.
  It now always returns a boolean (`db/007`). Only the new `set_onboarding_step` was exposed; never deployed.
- Vercel functions moved to Dublin (dub1) at project level: `vercel.json` regions were being ignored (iad1).

## D-012 · Stage 5 billing engine and ledger
- Split of work: what to charge is decided by a pure TypeScript engine (`src/core/billing.ts`, 32 unit tests);
  posting, allocation and balances are authoritative in Postgres (`db/009`), in one transaction with row locks
  (`post_charges`, `make_adjustment`, `app.apply_credits`). The engine can be re-run safely: unique indexes
  make every billing-run and recurring charge exist once per tenancy, type and period.
- When charges are made: a nightly Vercel Cron (00:15 UTC, 03:15 Nairobi) creates each period's charges
  `billing_lead_days` (default 5) before the due day, catching up missed days (at most 24 periods per tenancy).
  "Run billing now" uses the same engine. The cron connects as `rentife_billing`, which can read what billing
  needs and post only through `post_charges`.
- First month billed (`tenancies.billing_from`): the tenancy start, but never a month already past its due day
  at the time the tenancy is recorded, so moving existing tenants onto Rentife never back-bills old months.
  Opening balances are entered as a charge (Stage 6 adds bulk import of arrears).
- Pro-rata: monthly amount × days occupied ÷ days in that month, rounded to the nearest whole shilling
  (half rounds up). Quarterly rent pro-rates each month of the quarter separately. Move-out mid-month credits
  the unused days as a credit note.
- Ledger: append-only. Charges, payments (Stage 6), credit notes, waivers and write-offs are entries; nothing is
  edited or deleted (triggers refuse it). Credits pay off the oldest charge first, then by charge-type priority.
  A charge is "waived" only if waivers/write-offs covered all of it (`db/012`). Only owners may write off.
- Invoices: one per tenancy per month, numbered `INV-YYYY-000001` per organisation with no gaps.
- Acceptance: `tests/billing-seed.ts` simulates six months of daily runs on a 58-tenancy demo organisation
  with move-ins, move-outs, reviews, quarterly rent, recurring charges and adjustments, and reconciles every
  balance to the cent four independent ways (22 checks, rolled back).
- Test note: this container's network proxy rewrites the `Authorization` header to *.vercel.app, so the cron
  route also accepts the same secret in `x-cron-secret` (constant-time compare).

## D-013 · Stage 6 payments: ingestion, matching, receipts
- Bring your own Daraja app (masterplan §4.3): the owner enters consumer key/secret (and optional passkey) in
  `/app/payments/connect`; they go straight into Supabase Vault via `save_daraja` and are never returned to the
  browser. Only the `rentife_payments` role can decrypt them (`app.daraja_credentials`), from server actions that
  first check the person is the owner.
- Callback URL per organisation: `/api/hooks/c2b/<integration id>/<secret>/{confirm|validate}`. Only a sha256 of
  the secret is stored; re-registering issues a new one (the previous stays valid until Safaricom accepts the
  new URL). Daraja rejects URLs containing "mpesa", hence `hooks/c2b`. Validation always accepts (never reject rent).
- Ingestion: every callback is stored raw (immutable, even with a wrong secret, flagged `secret_ok = false`);
  payments are unique per (organisation, M-Pesa TransID), so retries and duplicates are no-ops. The webhook answers
  Safaricom as soon as the raw event and payment are saved and matches straight after the response (`after()`),
  reading the pgmq `payments_ingest` queue; a daily cron and "Check again" drain anything left.
- Matching (`src/core/matching.ts`, 38 tests): exact code/alias 100 (the whole account number is tried before
  single words, so "ACA A3" can't be confused with another unit's short alias "A3"), learned phone 90, the
  tenant's own phone 90 (phones are compared as sha256 of 2547XXXXXXXX, the form Safaricom hashes), one-character
  code typo 70, name similarity up to 60 (order-insensitive, first-name-only tolerant), amount up to 30.
  Auto-match needs ≥ 90, a margin ≥ 15 and a strong signal or two signals; otherwise up to 3 suggestions go to review.
- Allocation and receipts happen in one transaction (`app.apply_payment`): ledger credit, oldest-first allocation,
  receipt `RCT-YYYY-000001` with an 8-character verify code, and the SMS receipt queued in `message_outbox`
  (sent from Stage 7 when Africa's Talking is connected). Public check page `/r/<code>` shows only number,
  amount, date, property and validity.
- Review: assign, split (parts must add up) or "not ours" (needs a note, ledger untouched). Assigning teaches
  `payer_links` so that phone matches automatically next time. Reversal (owner): a debit plus negative
  allocations that reopen exactly what the payment paid; receipts are voided; reversed credit is never reused.
- Statement import: M-PESA business statement or bank CSV/Excel → preview (duplicates marked) → same pipeline.
  PDF statements are not supported yet.
- Connections: serverless instances are frozen between requests and a held pooler connection keeps its slot,
  which exhausted the session pool (EMAXCONNSESSION, pool_size 15) under a burst. Payments code now opens a
  connection per request and always closes it (`withPaymentsDb`). Follow-up: give the admin connection the same treatment.
- Acceptance (live, `tests/payments-live.py`): 100 C2B confirmations + 10 duplicates through the real webhook on
  the "Mwangaza Homes (demo)" organisation → 92 % auto-matched, 0 wrong, 8 sent to review, duplicates ignored,
  receipt p95 0.2 s, balances reconcile. Not yet done: the real Daraja sandbox round trip (needs sandbox keys)
  and the 500-per-minute load test (Stage 13).

## D-014 · Stage 7 reminders and messaging
- Engine (`src/core/reminders.ts`, 27 tests incl. a simulated month for 5 tenants): offsets from each rent charge's
  due date; T−3/T0/T+3/T+7 to the tenant, T+7 also alerts the landlord, T+14/T+30 landlord-only. Only today's
  reminders are produced (a missed day is skipped, never sent late). Stops when the charge or balance is paid,
  and while a payment plan is active — checked when queuing and again just before sending.
- Timing: 09:00 Nairobi; never in quiet hours (organisation setting, default 21:00–07:00), never Sunday before
  12:00, never on a public holiday (`public_holidays`, national list; Eid and one-off gazetted days added when
  announced). Receipts, sign-in codes and portal links are tenant-triggered and go out at any hour.
- Outbox: every message is a `message_outbox` row with a dedupe key, so every job is safe to re-run. The sender
  (`rentife_jobs` role) claims due rows (skip-locked), renders the §12 template in the tenant's language, then
  WhatsApp (if consented and configured) → SMS fallback. Without provider keys a message is logged honestly as
  "SMS not connected"; demo organisations (`is_demo`) log "simulated" and never send.
- Scheduling: Vercel Hobby allows daily crons only, so Supabase pg_cron calls `/api/jobs/tick` every 2 minutes
  (send, match payments) and `/api/jobs/daily` at 06:00 UTC (reminders, plans) via pg_net; the shared secret
  lives in Vault (`rentife_cron_secret`) and in Vercel as `JOBS_SECRET`.
- Portal links in messages are 32-character HMAC tokens (`/p/<token>`) so a reminder fits in one SMS.
- Notices are checked against a block-list of threatening words (masterplan §13). "Send reminder now" is limited to
  one per tenant per 24 hours (counting only reminders that actually went out).

## D-015 · Stage 8 tenant portal, STK Push and Ratiba
- Tenants have no account. Entry is a personal link `/p/<token>` (32-char HMAC of the tenant id and their link version)
  or an SMS code (6 digits, hashed, 10 minutes, 5 tries, 3 per phone per hour; the newest code replaces older ones).
  Either sets a signed 30-day cookie that is re-checked against the link version on every request, so bumping
  `tenants.portal_link_version` revokes links and sessions at once. Codes are masked in the landlord's message log.
- The portal server acts for exactly one tenant through SECURITY DEFINER functions (`portal_*`) that check the
  tenancy belongs to that tenant; they are callable only by the service roles, never from a browser.
- Server-rendered, forms work without JavaScript (balance and pay instructions always visible). 136 KB of
  compressed JavaScript at 360 px over simulated 3G; balance shown in about a second.
- STK Push uses the organisation's own Daraja app and passkey. Results arrive at `/api/hooks/stk/<integration>/<key>`
  (key derived from `JOBS_SECRET`, nothing extra stored); success records the payment (deduplicated with the C2B
  confirmation by M-Pesa receipt number) and applies it to the tenancy that was asked. Prompts with no answer
  after 90 seconds are queried every 2 minutes.
- Ratiba (standing orders) needs Safaricom to enable the API on the Daraja app; it stays off until `RATIBA_ENABLED=1`.
  Until then the portal explains how to set up Ratiba in the M-PESA app with the Paybill and account.
- Rent history letter: on-time means the rent charge was fully paid on or before its due date (cash basis, from
  allocations); each letter gets a code checked at `/v/<code>`.

## D-016 · Stage 9 operations
- Meter rounds: units in walking order; photo → reading (Claude vision when `ANTHROPIC_API_KEY` is set; 500 photos
  per organisation per day) → caretaker confirms. The round works offline: readings (photo shrunk to ≤ 1280 px) wait
  in the phone's storage and send when the connection returns. The first reading of a meter is a baseline (not billed).
- Flags before billing: lower than last month, or more than the property's spike % (default 50) above the 3-month
  average. The manager confirms (optionally overriding the units) or sends it back for a re-read.
- A confirmed reading becomes a `meter` charge (units × rate + fixed fee) due with next month's rent, with the photo
  attached (`charges.evidence_path`); the tenant gets the §12 `meter_bill` SMS and sees the photo in the portal.
  Shared meters: `confirm_reading` accepts a percentage split across tenancies.
- Maintenance: tickets from the portal, staff or caretakers; statuses New → Assigned → In progress → Waiting for tenant
  → Done; closing needs an "after" photo; tenants are messaged on each status change and can confirm or reopen within
  72 hours. Costs are recorded by owners/managers (they become expenses in Stage 10). WhatsApp intake waits for the
  WhatsApp Cloud account.
- Inspections: room-by-room templates by unit type; move-out shows the move-in condition and photos beside each item;
  completed reports are acknowledged by the tenant in the portal. Deposits: an append-only ledger (held → deductions
  linked to inspection items → refunded) that can never refund more than is held.
- Listings: vacant or on-notice units get a public page `/l/<slug>` and WhatsApp share text; a contact phone is required.
  `{{LISTING_PORTAL_API}}` stays a placeholder for portal integrations.
- Photos live in private buckets and are shown only through 10-minute signed URLs after RLS confirms access.

## D-017 · Stage 10 owners, reports and tax centre
- Owner statements (`src/core/statements.ts`, tested): cash basis — payments credited minus reversals in the month for
  the owner's properties; commission = rate (basis points, rounded to the shilling) + optional fixed fee per occupied
  unit; minus approved expenses; a negative result remits nothing and carries forward. A remitted statement is final.
  Statements are prepared and emailed (PDF, Resend) on the organisation's statement day (default the 5th) and on demand.
- Expenses: repair costs become expenses automatically; on an owner's property anything above the organisation's
  threshold (default KSh 10,000, `{{OWNER_APPROVAL_THRESHOLD}}`) waits for that owner, who approves or declines with a
  reason in the owner portal. Managers cannot approve for owners.
- Tax centre (`src/core/tax.ts`): figures come only from `tax_config` (versioned by date, Rentife-staff editable):
  resident rate, due day, annual band, non-resident rate. Residential rent received on a cash basis (allocations to rent
  charges by payment date); commercial units (shop/office) listed separately; band warning; mark as filed with the
  iTax reference; landlord reminders on T−5 and T−1 unless filed. No scraping or direct filing. Seed values (7.5%,
  20th, KSh 288,000–15,000,000, non-resident 30%) must be confirmed by a tax adviser before launch.
- Reports: collection rate, arrears ageing, occupancy, income by property, punctuality, utilities, maintenance; CSV
  export and print-to-PDF. All read with the viewer's permissions.
- Owner portal is read-only apart from expense decisions; amounts stay in KES (FX display not built).

## D-018 · Stage 11 subscriptions, read-only mode and admin console
- Lifecycle (`src/core/subscription.ts`, tested): free until the first automatically matched payment, then a trial
  (`trial_days`, 30); afterwards an invoice each month on the 1st (catching up if missed) for the occupied units at the
  plan price, due after `invoice_due_days` (7); unpaid after the due date → past due; `grace_days` (14) after the due
  date → read-only. Paying every open invoice restores the account at once. Settings live in `platform_settings`.
- Read-only blocks signed-in landlords and staff from changing data (database trigger, clear message). It never stops
  M-Pesa ingestion, matching, receipts, the tenant portal or Rentife's own jobs.
- Dunning: landlord emails/SMS when an invoice is due, overdue and when the account becomes read-only.
- Paying Rentife: card via Paystack (webhook verified with HMAC-SHA512; refuses everything until a key is set), or
  M-Pesa to `{{RENTIFE_PAYBILL}}` once it exists, or marked paid by staff in the admin console.
- Admin console (staff only): organisations and their plans, extend trial/change status/mark paid, platform settings,
  tax configuration, feature flags, announcements and webhook replay. Viewing a landlord's data needs the owner's
  time-limited consent (`support_access_until`) and is logged.

## D-019 · Stage 12 mobile app (Expo, Android first)
- `mobile/` is an Expo Router app (SDK 58) for landlords, managers, accountants and caretakers; tenants keep the web
  portal. iOS is out of scope for v1.
- The app holds only the public Supabase URL and anon key (for sign-in and two-step codes). All data goes through
  `/api/mobile/*` with the user's access token in `x-rentife-token`, so RLS and the database functions are the same
  as on the web; owners and managers who must use two-step sign-in are refused until the code is entered.
- Shared, tested code in `src/core`: `mobile-api.ts` (response shapes) and `sync.ts` (offline queue rules: one entry
  per unit + meter + month, last value wins, retry with backoff, pause when signed out, never silently dropped).
  The server's `save_reading` upsert makes retries safe.
- Push notifications: devices register an Expo push token; a trigger queues one notification per new payment for
  owners and managers who can see it (never caretakers); the webhook sends them within seconds and the 2-minute job
  catches the rest. Demo organisations are recorded as "simulated". A token moves to whoever signed in on that phone last.
- Caretakers see inspections in their properties with the unit but not the tenant's name (`inspection_board`).

## D-020 · Stage 13 hardening
- Site-wide security headers (HSTS, nosniff, SAMEORIGIN framing, referrer and permissions policies) and a minimal
  CSP (frame-ancestors, object-src, base-uri, form-action incl. Paystack checkout). A nonce-based script-src is deferred.
- Web sessions end after 12 hours without activity (middleware cookie); new browsers/phones trigger a "new sign-in"
  email (random device id, hashed; no IP stored; not for a person's first device).
- Data subject requests are handled by staff in the admin console; deletion erases personal fields only when the
  tenant has no live tenancy and owes nothing, and keeps financial records.
- Database connections retry only the connect step when the pooler is full (found by the load test); admin
  connections are per request and closed after the response.
- Health: jobs write heartbeats; `/status` and `/api/health` show aggregate health only.
- Webhooks: optional Safaricom IP allow-list (`SAFARICOM_CALLBACK_IPS`) and a shortcode check; the "confirmations
  without a payment" list with replay is the dead-letter queue.
