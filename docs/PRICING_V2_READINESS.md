# Pricing v2: deployment readiness report

Status: **live since 25 Dec 2026** (approved by the owner). `db/031` applied to production, branch merged into `main`, deployed.
After applying: all 4 existing organisations on v1, new organisations default to v2, both historical invoices untouched; live database checks 202/202 (`docs/test-reports/pricing-v2/database-live.txt`).

## New pricing (new customers)

| Occupied units | Rate per occupied unit / month | Example |
|---|---|---|
| 1–49 | KSh 120 | 30 units → KSh 3,600 |
| 50–99 | KSh 110 | 50 units → KSh 5,500 |
| 100–199 | KSh 100 | 100 units → KSh 10,000 |
| 200+ | Custom quotation | agreed by staff in the admin console |

Monthly fee = max(occupied units × the band's rate, KSh 1,200). The band's rate applies to the whole portfolio.
Vacant units free; 0 occupied units = KSh 0; setup free; prices exclude VAT (16% added only while the
`vat_registered` platform setting is on — off today, as invoices are now).

## Billing policy (consistent with the existing cycle)

- One invoice on the 1st of each month, for that month, priced on occupied units (including tenants on notice) across all properties that day.
- Occupancy changes, new properties and band changes during a month apply from the next invoice. No mid-month charges or refunds. Band moves are automatic both ways (no manual upgrades/downgrades).
- New (v2) customers: the first invoice after the trial covers only the remaining days of that month (by the day). Legacy customers keep today's behaviour exactly.
- Unpaid → past due → read-only after 14 days' grace, restored on payment (unchanged). Archived organisations are not invoiced (unchanged).

## Existing customers are protected

- Every organisation that exists when `db/031_pricing_v2.sql` runs stays on **legacy v1** (KSh 80/60/40 with the old minimums). Only organisations created afterwards start on v2.
- Historical invoices and payments are untouched (new invoice columns are nullable and stay empty on old rows).
- Prices change only through **staff-scheduled changes** in the admin console: target pricing, optional custom rate, effective month, reason, and a required confirmation that the customer was told in writing. Earliest effective month enforces the Terms' 30 days' notice and never reprices an invoice already issued. One scheduled change per organisation; cancellable until applied.
- The change is applied by the invoice job **in the same transaction** as the first invoice it prices, and recorded with its first invoice number. History can't be edited or deleted; every schedule/cancel is in the admin audit log.
- The customer's Plan page shows "You keep your original pricing" (legacy) or "Your pricing changes from <month>: …, instead of …" as soon as a change is scheduled.

Live organisations today: 2 real (both "Arwign Homes", free, 0 occupied units, never invoiced) and 2 demos. All would stay on v1.

## Tests

- Unit tests: 9 suites, all passing, including `tests/pricing.test.ts` — 55 checks: every fee in the brief (0, 1, 10, 20, 30, 49, 50, 99, 100, 199, 200+), the 50 and 100 drops, minimum, vacant units, multiple properties, custom quotes, legacy v1 unchanged, proration (incl. leap year), VAT, notice rule, and the job's invoice payloads (first invoice, migration, quote needed, occupancy change). Report: `docs/test-reports/pricing-v2/pricing.txt`.
- Database: migration + the full RLS suite + `db/tests/pricing_v2.sql` (16 checks: grandfathering, old invoices untouched, new orgs on v2, owners can't schedule or change pricing, notice confirmation required, one scheduled change, visibility, atomic apply with invoice, no double invoice, legacy payload still works) ran on the live database inside one transaction that was rolled back. 200 of 202 passed; the 2 failures also fail without this change (see Outstanding). Report: `docs/test-reports/pricing-v2/database.txt`.
- Manual: calculator driven through every brief value in a browser (all correct, no console errors); pricing page and homepage at 1440 px and 390 px with no horizontal overflow; production build and type check pass.

## Files

New: `src/core/pricing.ts`, `db/031_pricing_v2.sql`, `db/tests/pricing_v2.sql`, `tests/pricing.test.ts`, this report.
Changed: `src/content/pricing.ts`, `src/components/PricingCards.tsx`, `src/components/CostCalculator.tsx`, `src/app/(marketing)/pricing/page.tsx`, `src/app/(marketing)/page.tsx`, `src/app/layout.tsx` (JSON-LD), `src/content/legal.ts` (Terms §7 wording), `src/content/guides.ts`, `src/lib/jobs/subscriptions.ts`, `src/app/app/(shell)/subscription/page.tsx`, `src/app/admin/console-actions.ts`, `src/app/admin/orgs/page.tsx`, `src/app/admin/orgs/[id]/page.tsx`, `src/core/subscription.ts` (comment), `tests/subscription.test.ts`, `package.json`.

## To go live (needs approval)

1. Apply `db/031_pricing_v2.sql` to production (idempotent).
2. Merge `claude/pricing-v2` into `main` and deploy to production.
3. Check `/pricing`, an admin organisation page and the Plan page; the next daily job run reports `pricingChanges` and `needsQuote` counts.

Order matters: apply the migration before deploying, so the job never runs new code against the old schema.

## Outstanding

- **Terms change:** §7 now mentions size bands, quotations and the prorated first invoice. Have your advocate confirm, and decide whether existing users need notice of the wording change.
- **VAT status:** confirm whether Rentife is VAT-registered; switch `vat_registered` on in the admin settings only then (not yet editable in the console; one SQL update).
- **Fixed (approved), not related to pricing:** the live `unit_board` and `inspection_board` views had been changed to `security_invoker=on` outside the repo, hiding units and inspections from caretakers. Reset to the repo definition on 25 Dec 2026; both caretaker checks pass again.
- `docs/pricing-research.md`, `DECISIONS.md` and `CHANGELOG.md` keep the old prices as history.
