# Stage 11 test notes

- `unit.txt`: all unit suites, incl. 14 subscription lifecycle checks; `lifecycle.txt` is the simulated
  free → trial → active → past due → read-only → restored timeline written by `tests/subscription.test.ts`.
- `e2e-live.txt` (18/18) on rentife.vercel.app with the demo organisation, driving the real daily job with a
  simulated date. Earlier runs failed for test-data reasons, fixed in the test, not the app:
  - a read-only test payment named "TEST" for KSh 2,000 also fitted another tenant by name and amount, so it went to
    review (score margin under 15) — correct matching behaviour; the test payer now has a distinct name;
  - paying only December left the catch-up January invoice open, so the account stayed read-only — correct; the test
    now pays everything owed;
  - two checks read the page before the save had finished; they now wait for the confirmation.
- `rls.txt`: 163/163, incl. the "Plans:" checks (read-only blocks landlords but not payments or receipts, caretakers
  can't see Rentife invoices, paying restores at once).
- Not tested here: the signed-in admin console (needs a Rentife staff account, created by you), Paystack card payments
  (needs `PAYSTACK_SECRET_KEY`), and payment by M-Pesa to Rentife's own Paybill (`{{RENTIFE_PAYBILL}}` not set).
