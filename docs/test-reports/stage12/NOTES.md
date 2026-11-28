# Stage 12 test notes

- `e2e-app.txt` (38/38): the app's **web build** at Android phone size (360 × 740) driven by Playwright against the
  live API on rentife.vercel.app, with the demo organisation. It covers owner sign-in with the two-step code, home
  figures (checked against the API), push notifications queued for new and uncertain payments, the review queue,
  the payments feed, request payment, the caretaker's home and tabs, the **offline meter round** (3 readings saved
  with no connection, a corrected value, photos; the app closed and reopened; everything synced by itself with the
  right values and photos; a photo-only reading asks for the typed number), repairs (can't close without an "after"
  photo) and an inspection (saved, then completed).
- `android-build.txt`: the app type-checks and compiles to a Hermes bundle for Android (`expo export`).
- `unit.txt`: all unit suites, including 32 offline-sync checks (`tests/sync.test.ts`) with a simulated 30-unit round
  on a flaky connection (lost requests, lost replies, 502s): every reading arrives once, with the corrected value.
- `rls.txt`: 174/174, with 11 new checks (push tokens are private, only the jobs service sends pushes, pushes go to
  owners/managers and never caretakers or other organisations, caretakers see inspections in their properties but
  not tenants' names).

## Bugs found and fixed while testing
- Caretakers could not see any inspections (web or app): the policy checked tenancies, which caretakers can't read.
  Fixed in `db/028` with a checked helper and `inspection_board` (unit shown; tenant name only to roles that may
  see tenants). The web inspection page now uses the same view.
- Screens hidden from the tab bar could not be opened in this router version: request payment, repair and
  inspection detail now sit in a stack above the tabs (which also makes Android's back button work).
- Photos queued offline kept a temporary address that did not survive closing the app; they are now copied into
  the app's own storage until sent, then deleted. A photo that is lost anyway is reported instead of retried forever.
- Layout at 360 px: money figures were cut off and six tab labels were squashed; money tiles are now full width and
  each role has at most five tabs.

## Test-side fixes (not app bugs)
- The first "uncertain" test payments were not uncertain (one had a comma in the amount, which the webhook rejects;
  another fitted one tenant by name and amount). The test now uses a payer name three tenants share and an amount
  nobody owes. One run took more than 20 s to upload the "after" photo; the test now waits up to 45 s, the same as
  the app's own upload timeout.

## Not done here (needs Rentife's accounts)
- **APK**: the Android SDK download (dl.google.com) is blocked in this environment, so no local Gradle build. Run
  `eas build -p android --profile preview` on Rentife's Expo account (see `mobile/README.md`).
- **Real push delivery and device screenshots**: need a physical Android phone, the EAS project id and Firebase
  credentials. The screenshots in `docs/samples/stage12` are the web build at phone size, not a device.
- **Android 10 low-end device check**: not possible without a device or emulator here. The app keeps to plain React
  Native views, the system font, ~1280 px JPEG photos and a 3.5 MB Hermes bundle; the real-device check remains.
