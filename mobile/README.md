# Mobile app (Capacitor + PWA)

## Install today — PWA (no store needed)
Open the hosted web wallet on the phone browser → *Add to Home Screen /
Install app*. The PWA manifest + service worker make it installable and
offline-capable for the app shell (RPC calls still need internet and are
never cached).

## Native Android / iOS (Capacitor)
```bash
npm install
npm run build
npx cap sync
npx cap open android   # Android Studio — build APK/AAB there
npx cap open ios       # Xcode on macOS — build/archive there
```
This VM has no Android SDK or Xcode, so no APK/IPA was built here; the
`android/` and `ios/` projects are scaffolded (where the CLI allowed) and
`.github/workflows/platforms.yml` builds a debug APK in CI. Release builds
need: Android Studio + a signing keystore, macOS + Xcode, a Google Play
developer account (US$25 one-time) and an Apple Developer account
(US$99/year) — all Khokon's/foundation's to create.

Security note: today the encrypted vault sits in WebView local storage
(same AES-GCM + PBKDF2 vault as web, auto-lock on backgrounding). Moving
the vault to platform secure storage (Android Keystore / iOS Keychain via
a Capacitor plugin) is planned future work — see PLATFORMS.md.
