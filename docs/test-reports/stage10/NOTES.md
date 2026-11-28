# Stage 10 test notes

- `unit.txt`: owner statement and tax maths, 21 checks (statements-tax), incl. a six-month reconciliation to the cent.
- `e2e-live.txt` (28/29): statement and tax figures on the live site match independent SQL over the ledger, and a
  temporary 10% `tax_config` row changes the figures (removed afterwards). The one ✘, "Stage 9 repair cost became an
  expense automatically", was expected: that repair cost was recorded in Stage 9, before the ticket → expense trigger
  existed. `db/025` backfills such costs (1 created), and `rls.txt` now proves the trigger ("recording a repair cost
  creates the expense").
- `rls.txt`: 153/153, incl. 9 Stage 10 checks (owner approvals, final remitted statements, caretaker and other-org
  isolation, tax configuration locked).
- FX display currency for diaspora owners (`{{DISPLAY_CURRENCIES}}`, `{{FX_PROVIDER}}`) is not built: no provider chosen.
