# Stage 9 test notes

The main run (`stage9.js`) stopped partway, so the results are split across three files. Every ✘ below was
investigated; the cause and the fix are noted.

1. **Main run** (meter rounds, offline queue, spike flag, re-read, billing, maintenance, inspections). The console
   output was the record; no report file was written because the run stopped at the deposit step. In it:
   - ✔ all meter-round steps, offline queue and sync, spike flag, re-read, KSh 2,000 charge with photo, meter-bill SMS,
     "after" photo required, caretaker closes with photo, tenant confirms the fix, move-in and move-out inspections.
   - ✘ "tenant sees the meter photo": two causes. (a) A real bug: `storage-js` returns `signedURL` (relative), not
     `signedUrl`, so no photo links were produced. Fixed in `src/lib/storage.ts`. (b) After the fix the check still ran
     before the image had loaded. Re-run with a wait in `e2e-acceptance-deposits.txt`: ✔.
   - The run stopped at the deposit form (a test bug: clicking the summary closed an open form).
   Earlier attempts also found and fixed: caretakers' readings were rejected ("Unit not found") because the endpoint
   read `units` (owner-only) instead of `unit_board`; the ticket page 404'd because `tickets.unit_id` had no foreign key.
2. **`e2e-acceptance-deposits.txt`**: acceptance (photo in the portal), deposits, caretaker limits, phone widths. The
   one ✘ (listing) was a real gap: the demo organisation had no contact phone, so the listing had no way to contact the
   landlord. Publishing now requires a contact phone.
3. **`e2e-listing.txt`**: the listing re-test after that change (2/2).
4. **`rls.txt`**: 144/144, including 15 operations checks.

Photo reading by AI was not exercised: it needs `ANTHROPIC_API_KEY` (readings were typed, as they would be without it).
