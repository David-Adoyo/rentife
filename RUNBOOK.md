# Rentife runbook

Operational procedures for Rentife in production. Times are Africa/Nairobi.

## Where things run
- **Web app, API, webhooks:** Vercel project `rentife` (region dub1), domain rentife.co.ke.
- **Database, auth, storage, schedules:** Supabase project (eu-west-1). `pg_cron` calls `/api/jobs/tick` every
  2 minutes and `/api/jobs/daily` at 06:00 UTC (09:00 Nairobi) with the `rentife_cron_secret` Vault secret
  (= Vercel `JOBS_SECRET`).
- **Mobile app:** Expo / EAS (`mobile/`), Android only.
- **Health:** `/status` (public page) and `/api/health` (200 healthy, 503 when something is down). Point the uptime
  monitor (Better Stack, `{{STATUS_MONITOR}}`) at `/api/health` every minute and alert by SMS and email.

## If payments stop arriving
1. Open `/status`. "Payment processing" shows whether payments are waiting to be matched.
2. Admin console → Webhooks: callbacks in the last 24 hours, rejected callbacks (wrong secret, unknown
   integration, IP not on `SAFARICOM_CALLBACK_IPS`, shortcode mismatch) and **confirmations without a payment**
   (the dead-letter list). Press **Replay** on each; duplicates are ignored, so replaying is always safe.
3. If one landlord is affected, ask them to press "Test the connection" and "Register payment notifications" in
   Payments → Connect M-Pesa (keys changed or expired in Daraja).
4. If every landlord is affected, check Vercel function logs for `/api/hooks/c2b/…` and Supabase status.
5. Rent is never at risk: it is paid to the landlord's own Paybill/Till. Missed confirmations can also be filled in
   from the landlord's M-PESA statement (Payments → Import statement).

## Database connection limits
The Supabase pooler (session mode) allows 15 clients. Every server connection is short-lived and closed after
each request; when the pool is momentarily full the code waits and retries the **connection** (never the work) for
up to ~10 seconds (`src/lib/db/retry.ts`). Seeing `EMAXCONNSESSION` in the logs repeatedly means sustained
overload: raise the pool size in Supabase (Database → Connection pooling) or move payments to transaction mode.

## Backups and restore
- **Required before launch:** a paid Supabase plan with daily backups and **point-in-time recovery** turned on
  (Project settings → Add-ons → PITR). On 28 Nov 2026 PITR was off and the project listed no backups.
- **Restore from PITR (main procedure):** Supabase dashboard → Database → Backups → Point in time → choose a
  time just before the incident → restore (the project is unavailable while it runs). Then: check `/status`, replay
  any confirmations that arrived during the restore window from the Webhooks page, and tell affected landlords.
- **Logical drill (every quarter, and before launch):**
  `SUPABASE_ACCESS_TOKEN=… SUPABASE_PROJECT_REF=… DRILL_DIR=/secure/folder python3 scripts/restore_drill.py`
  It exports every public table to JSON, restores into a scratch schema, compares row counts and checksums with
  the live tables and the money totals, then drops the scratch schema. Last result (28 Nov 2026): **PASS**, 66/66
  tables, 11,838 rows, backup 116 s, restore 185 s (`docs/test-reports/stage13/restore-drill.txt`). The JSON files
  contain personal data: keep them in an encrypted folder and delete them after the drill.
- Limitation: JSON can't tell a jsonb `null` from SQL NULL; a JSON restore into the real schema must review
  NOT NULL jsonb columns (e.g. `platform_settings.value`). PITR and `pg_dump` don't have this problem.
- **Schema** is in git: `db/000…030` applied in order, then `db/tests/rls.sql` (rolls back) must pass.

## Data subject requests (Kenya Data Protection Act)
Admin console → Data requests. Find the tenant, log the request (access, correction or deletion) and agree the
reply with the landlord (the controller). Access: download the JSON. Correction: the landlord edits the tenant.
Deletion: "Erase personal details" (type ERASE); refused while the tenant has a live tenancy or owes money; rent and
payment records stay. Close the request with what was done. Retention period: `{{RETENTION_YEARS}}` (lawyer).

## Admin console access
- Sign-in: https://rentife.co.ke/admin/login (email, password, then a 6-digit code from an authenticator app).
- Forgot password: "Forgot password?" on the sign-in page emails a link that works once, for 1 hour (at most 3 an hour).
  It keeps the authenticator and asks for its code. An account that never connected an authenticator does the full set-up.
- New admin, or an admin who lost their phone: run the invite tool with the database owner connection string
  (Supabase → Connect → "postgres" connection). It prints a link that works once, for 24 hours:
  `ADMIN_TOOL_DATABASE_URL='postgres://…' npx tsx scripts/admin-invite.mts person@example.com --create "Full name"`
  (leave out `--create` for an existing admin). Send the link privately. The app's own login can't create invites (db/038).

## Tenant messages
- Order: WhatsApp (tenant agreed), then email (unless they turned it off), then SMS. Each works once its keys are in Vercel.
- Tenants no channel can reach are listed in Messages, "Couldn't reach", for the landlord to contact by hand.
- Email delivery reports (bounces, spam complaints): in Resend, add a webhook to `/api/hooks/email` for delivered, bounced,
  failed, suppressed and complained, and put its signing secret in Vercel as `RESEND_WEBHOOK_SECRET`. Without it, emails stay "Sent".
- WhatsApp: templates must be approved as `rentife_<key>_<en|sw>` (`src/lib/messages.ts`); `rentife_otp_*` in the
  Authentication category with a copy-code button. Webhook: `/api/hooks/whatsapp`, field "messages".

## Security incidents
1. Contain: rotate the affected secret (Vercel env, Supabase Vault, Daraja keys via the landlord), revoke sessions
   (Supabase Auth → users → sign out), turn on `SAFARICOM_CALLBACK_IPS` if callbacks are being forged.
2. Assess with the audit logs (Activity per organisation, admin audit log for staff actions).
3. The Data Protection Act requires notifying the Data Commissioner within 72 hours of becoming aware of a breach
   affecting personal data, and affected people where there is real risk; agree wording with a lawyer.

## Releasing
- `main` deploys with `vercel deploy --prod`; CI (`.github/workflows/ci.yml`) runs type checks, unit tests, the web
  build and the Android bundle on every push.
- Database changes: add `db/0NN_*.sql` (idempotent), apply, then run `db/tests/rls.sql`.
- Android: `cd mobile && npx eas-cli@latest build -p android --profile production`.

## Load test
`scripts` don't include the load generator because it targets production; the method is in
`docs/test-reports/stage13/load-test.txt`: 500 confirmations a minute for 3 minutes on an archived, demo-flagged
"Load test (demo)" organisation, plus a 100-at-once burst and replays.
