# Rentife launch readiness report

28 November 2026 · version 0.18.0 · production: https://rentife.co.ke (Vercel team aislearena, project rentife; fallback address https://rentife-ivory.vercel.app). Moved from the aldo-tech team on 24 December 2026.

**Verdict: the product is built and tested end to end, but not ready for paying landlords yet.** Six items need
your accounts, money or a lawyer before launch (marked **You**). Everything marked **Done** was checked on the
live site; the evidence is in `docs/test-reports/stage13/`.

## Blockers (must be done before the first paying landlord)
| # | Item | Why it blocks | Who |
|---|---|---|---|
| 1 | Turn on Supabase backups with point-in-time recovery (paid plan) | The project has no backups today. A bad deploy or mistake could lose payment records. | **You** |
| 2 | Legal texts drafted (Terms v1.0, Privacy Notice, DPA, published 3 Dec 2026, accepted by tick-box at sign-up). Still needed: company legal name, registration number and registered address in the texts, and a review by a Kenyan advocate | The documents are complete but name `{{COMPANY_LEGAL_NAME}}`, `{{COMPANY_REG_NO}}`, `{{REGISTERED_ADDRESS}}` | **You + lawyer** |
| 3 | ODPC registration number (`{{ODPC_REG_NO}}`) | The Data Protection Act requires registration; the footer line shows a placeholder. | **You** |
| 4 | Messaging accounts: Africa's Talking (sender ID), WhatsApp Business, Resend domain verified | Receipts and reminders are queued but not sent by SMS/WhatsApp until these exist. | **You** |
| 5 | A real Daraja test (Stage 6 "proof one") with your sandbox keys, then a production Paybill | Matching is proven on simulated callbacks; one real Safaricom round trip is still outstanding. | **You** (send keys) |
| 6 | Tax values re-checked with a tax adviser/KRA (7.5%, 20th, KSh 288,000–15,000,000 band) and Kiswahili copy reviewed by a native speaker (`{{SW_REVIEW_DONE}}`) | Figures and translations were prepared from published sources and are marked for review. | **You** |

## §13 Security, privacy and compliance
| Item | Status | Evidence |
|---|---|---|
| Data minimisation: no full IDs, phones hashed for matching, last 3 digits shown | Done | Schema (`tenants.national_id_last4`, `payments.msisdn_hash`); RLS suite |
| Privacy notice, DPA | **You** | Placeholders at /legal/privacy, /legal/dpa |
| ODPC registration | **You** | Footer placeholder |
| Retention schedule | **You** | `{{RETENTION_YEARS}}` in RUNBOOK and admin page |
| Data subject requests in the admin console (access export, correction via landlord, deletion where lawful) | Done (DB-tested; staff UI not tried signed in — needs a staff account) | `/admin/privacy`, `db/029`; RLS checks "Privacy: …" |
| TLS everywhere, HSTS, nosniff, frame/referrer/permissions policies, minimal CSP | Done | `e2e-live.txt`; strict `script-src` CSP with nonces is a follow-up |
| Daraja credentials encrypted, never returned | Done (Stage 6) | Vault-backed `save_daraja` |
| Signed URLs with short expiry for files | Done (10 minutes) | `src/lib/storage.ts` |
| 2FA for owners and managers | Done | Web and app both enforce it |
| Session timeouts | Done (web: 12 hours idle) | `e2e-live.txt` |
| New-device email alerts | Done (web and app) | `e2e-live.txt`, RLS "Devices: …" |
| Rate-limited OTP | Done (3 codes per hour per phone, attempts counted) | `db/019` |
| Append-only audit log, visible to owners | Done | Activity page; admin audit log |
| Webhooks: secret path, optional IP allow-list, payload checks, dedupe, fast 200, dead-letter list, replay | Done | `SAFARICOM_CALLBACK_IPS` (fill in `{{SAFARICOM_CALLBACK_IPS}}` from Safaricom), shortcode check, admin Webhooks page |
| Respectful collections (quiet hours, chosen channel, no third parties, block-list on notices) | Done (Stage 7) | `docs/test-reports/stage7` |
| Daily backups with PITR | **You** | See blocker 1 |
| Restore drill documented | Done | `RUNBOOK.md`, `restore-drill.txt` (PASS, 66/66 tables) |
| Legal pages | **You** | Placeholders, no drafted legal text |

## §14 Performance and quality budgets
| Budget | Result | Status |
|---|---|---|
| Marketing LCP < 2.0 s on 4G, CLS < 0.05, Lighthouse ≥ 95 | Home LCP 1.9 s, pricing 1.0 s; CLS 0; performance 99, accessibility 100 (home) | Met (home LCP close to the limit) |
| Dashboard interactive < 2.5 s, mid-range Android, 4G | 0.95 s (median of 3, 4× CPU slowdown) | Met |
| Tables virtualise beyond 200 rows | Lists are capped/paged at 100 rows; no list renders more than 200 | Met by paging (no virtualisation needed yet) |
| Tenant portal ≤ 150 KB JS, balance < 1.5 s on 3G | 139 KB JS transferred; FCP 1.3 s on slow 4G; works without JavaScript | Met for size; 3G check done in Stage 8 |
| Payment callback → receipt p95 < 30 s | **0.1 s** server-side, 0.4 s end to end at 500/min; burst of 100 at once all accepted | Met |
| Webhook uptime 99.9% | Monitor not yet set up | **You** (Better Stack account → `/api/health`) |

## Stage 13 deliverables
| Deliverable | Status |
|---|---|
| Security review checklist | Done (this report, §13 table) |
| Load test | Done: 1,500 confirmations at 500/min, 100% accepted and receipted, no duplicates on replay. It found a real problem (database pool exhaustion under bursts → HTTP 500), fixed with connection retry. |
| Backup restore drill | Done (logical drill PASS); PITR itself needs blocker 1 |
| Legal placeholders swapped | **You** (no legal text was drafted, by design) |
| ODPC line | Present with placeholder; **You** for the number |
| Status page | Done: `/status` and `/api/health`; external monitor needs your Better Stack account |
| Help centre content | Done: 15 English guides at `/help` (Kiswahili after native review) |
| Demo organisation | Done: "Mwangaza Homes (demo)", 64 units; messages are simulated, never sent |
| CI | Workflow added (`.github/workflows/ci.yml`); first run happens on the next push |

## Also outstanding (not blockers for a pilot)
- Android APK: needs Rentife's Expo account (`eas build -p android --profile preview`); push notifications also need
  Firebase credentials in EAS. Device testing on an Android 10 low-end phone is still to do.
- Anthropic API key for meter-photo reading and register import (both fall back to typing without it).
- Paystack key for card payments of Rentife subscriptions; Rentife's own Paybill (`{{RENTIFE_PAYBILL}}`).
- Signed-in walkthrough of the admin console with a real staff account (creating staff accounts was left to you).
- Stricter Content-Security-Policy for scripts (nonces).
- Revoke the Supabase access token shared during the build once the project is handed over.

## Test summary (latest runs)
Unit suites 8/8 (incl. 32 offline-sync checks) · RLS/database access 186/186 · Stage 13 live checks 10/10 ·
mobile app e2e 38/38 · subscription lifecycle e2e 18/18 · load test PASS · restore drill PASS.
