# Platforms

One wallet core/UI (`src/`, built by Vite into `dist/`) runs everywhere.
Same rules on every platform: non-custodial, 24-word seed, encrypted vault
on-device only, auto-lock on leaving, zero wallet fee, voluntary donations,
17 languages, multichain, fresh receiving address on every Receive open.

| Platform | Status | How |
|---|---|---|
| Web | ✅ Built | `npm run build`, host `dist/` anywhere (or IPFS) |
| PWA (installable) | ✅ Built | Open hosted site on phone → Add to Home Screen. Manifest + service worker in `public/` |
| Chrome/Edge/Brave extension | ✅ Built, loadable | `npm run build:extension`, load `extension/` unpacked. Store listing pending |
| Firefox extension | ✅ Built (MV3) | Load `extension/manifest.json` temporarily; AMO signing pending |
| Android | 🟡 Scaffolded + CI debug APK | Capacitor project in `android/`; no Android SDK on the build VM, so no APK built locally. CI builds a debug APK |
| iOS | 🟡 Scaffolded + CI compile check | Capacitor project in `ios/`; needs macOS/Xcode. CI does an unsigned simulator build |
| Linux PC | ✅ Built | Electron AppImage packaged locally (`release/`, gitignored) |
| Windows PC | 🟡 Config + CI | electron-builder NSIS config; built by CI on Windows runner |
| macOS PC | 🟡 Config + CI | electron-builder DMG config; built by CI on macOS runner |

## Build commands
```bash
npm install
npm run build            # web/PWA -> dist/
npm run build:extension  # extension -> extension/ (load unpacked)
npm run desktop          # run PC app (Electron)
npm run dist:desktop     # package PC installers for current OS
npm run cap:sync         # build + sync into android/ and ios/
npx cap open android     # Android Studio (APK/AAB, signing)
npx cap open ios         # Xcode on macOS (archive, signing)
```
CI: `.github/workflows/platforms.yml` builds the extension zip, desktop
installers (Linux/Windows/macOS), an Android debug APK, and an unsigned
iOS simulator build on every push/PR.

## Store publishing (accounts are Khokon's / the foundation's)
- **Google Play:** US$25 one-time developer account; signed AAB + listing.
- **Apple App Store:** US$99/year Apple Developer; signed archive + review.
  Crypto wallets face extra review (self-custody is allowed; no exchange/
  ICO features — this wallet has none).
- **Chrome Web Store:** US$5 one-time; zip + privacy policy + permission
  justifications (storage + the listed RPC hosts only).
- **Firefox AMO / Edge Add-ons:** free accounts; same extension zip.
- **Desktop signing:** Windows Authenticode certificate and Apple
  notarization (paid) to avoid OS "unknown publisher" warnings.

## Security notes per platform
- **Extension:** all code bundled locally, strict CSP, `storage` permission
  only, host permissions limited to the exact public RPC/API domains, no
  content scripts and no dApp provider injection (websites cannot talk to
  it). Popup closing auto-locks.
- **Mobile:** encrypted vault currently in WebView local storage (same
  AES-GCM + PBKDF2 vault as web), auto-lock on backgrounding. Future work:
  move vault key material to Android Keystore / iOS Keychain via a
  Capacitor secure-storage plugin, plus biometric unlock.
- **Desktop:** sandboxed Electron renderer, context isolation, no Node
  integration, external links open in the system browser, minimizing
  reloads to the password screen. Vault in app local storage.
- **PWA:** service worker caches only the same-origin app shell for
  offline start; blockchain RPC/API responses are never cached. Updates
  arrive with the hosted site — self-hosters control their own copy.
- **Design:** deliberately plain, human-designed fintech UI — one brand
  colour, drawn SVG logo, 1px borders, no gradients/glass/glow/emoji
  icons — identical across platforms.
