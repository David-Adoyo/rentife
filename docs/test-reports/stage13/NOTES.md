# Stage 13 test notes
- `load-test.txt`: 500 confirmations/min for 3 min on the archived "Load test (demo)" organisation, a 100-at-once
  burst and 50 replays. A first smoke run found HTTP 500s under a burst (pooler `EMAXCONNSESSION`); fixed with
  connection retry before this run. The smoke run also showed my own test-data mistake (phones paired with the wrong
  units, so payments correctly went to review); the test now pairs each unit with its tenant's phone.
- `restore-drill.txt`: logical backup → restore → checksum compare. The first attempt hit a jsonb-null limitation of
  JSON backups (documented in RUNBOOK) and a second compared against checksums taken before a live table changed;
  the drill now checksums each table as it is exported and lists tables that changed during the run.
- `performance.txt`: Lighthouse (marketing, portal) and the dashboard on a throttled phone profile. Lighthouse could
  not carry the dashboard sign-in, so the dashboard was timed with Playwright instead.
- `e2e-live.txt`: new-device alerts, idle sign-out, status, health, help, security headers, admin protection.
- `rls.txt`: 186/186 incl. 12 new checks (devices, privacy functions, health functions).
- `unit.txt`: all unit suites.
