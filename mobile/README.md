# Rentife for Android (Expo)

The landlord and caretaker app (masterplan Stage 12). Android first; no iOS build in v1.

- **Landlords and managers:** home (collected this month, arrears, review count, latest payments), payments feed,
  review queue (Rentife's top three guesses with reasons; assign or "not ours"), request payment (M-Pesa prompt),
  repairs, the meter round, and push notifications for every new payment.
- **Caretakers:** today's work, the meter round **offline** (readings and photos are kept on the phone and sent when
  there is signal, also after the app is closed), repairs (status, notes, "after" photo), inspections room by room.
- **Accountants:** home and payments, read-only.

Everything goes through `/api/mobile/*` on the web app with the user's Supabase access token, so the same Row Level
Security and database functions apply. The shared contract and the offline sync rules live in `../src/core`
(`mobile-api.ts`, `sync.ts`, tested by `../tests/sync.test.ts`).

## Run

```bash
cp .env.example .env.local   # public Supabase URL and anon key, API URL
npm install
npx expo start               # Expo Go or a development build
```

## Build an APK (needs Rentife's Expo account)

```bash
npx eas-cli@latest login
npx eas-cli@latest init                       # creates the EAS project; put its id in EAS_PROJECT_ID
npx eas-cli@latest build -p android --profile preview   # installable APK
```

Push notifications need the EAS project id and, for Android, Firebase Cloud Messaging credentials uploaded to EAS
(`eas credentials`). Until then the app explains that notifications aren't set up in this build.

## Checks

```bash
npx tsc --noEmit
npx expo export --platform android   # compiles the Hermes bundle
```
