# Development guide

Everything you need to run, test, and build the OS Non-custodial Wallet
locally — and to send your first pull request. Anyone can contribute;
see [CONTRIBUTING.md](../CONTRIBUTING.md) for the ground rules.

> ⚠️ **Mainnet only, unaudited, real funds.** Develop with a throwaway
> wallet only. Never use a seed phrase that holds real savings for
> testing, and never paste a real seed phrase, private key, or password
> into code, tests, issues, or commits.

## Prerequisites

| Tool | Version | Needed for |
| --- | --- | --- |
| Git | any recent | cloning / PRs |
| Node.js | **24 LTS** (see `.nvmrc`) | everything; the Capacitor CLI requires Node ≥ 24 |
| npm | bundled with Node | dependencies and scripts |
| Android Studio + JDK | latest | Android builds only (optional) |
| Xcode (macOS) | latest | iOS builds only (optional) |

No API keys, accounts, or `.env` files are needed for local development.
Market data comes from public exchange endpoints at runtime; balances and
broadcasting use public chain RPC/APIs (replaceable with your own node —
see [DECENTRALIZATION.md](../DECENTRALIZATION.md)).

```bash
# with nvm:
nvm install   # reads .nvmrc
nvm use
node --version   # v24.x
```

## Clone your fork

```bash
# Fork https://github.com/0xkhokon/os-non-custodial-wallet on GitHub first
git clone https://github.com/<your-username>/os-non-custodial-wallet.git
cd os-non-custodial-wallet
git remote add upstream https://github.com/0xkhokon/os-non-custodial-wallet.git
npm ci
```

Use `npm ci` (not `npm install`) so you get exactly the locked dependency
versions everyone else tests with.

## Run and verify

```bash
npm run dev        # Vite dev server — open the printed local URL
npm test           # unit tests (node --test)
npm run build      # production build into dist/
npm run preview    # preview the production build locally
```

Both `npm test` and `npm run build` must pass before you open a PR —
GitHub CI runs the same checks on every pull request.

### All scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Local development server with hot reload |
| `npm test` | Full unit-test suite in `test/` |
| `npm run build` | Production web build into `dist/` (static files, host anywhere) |
| `npm run preview` | Serve the production build locally |
| `npm run api` | Run the OS Market API server (`scripts/market-api-server.mjs`, see [API.md](API.md)) |
| `npm run build:extension` | Build the browser extension into `extension/` |
| `npm run cap:sync` | Build + sync web assets into the Android/iOS projects |
| `npm run desktop` | Run the Electron desktop app |
| `npm run dist:desktop` | Package desktop installers into `release/` |

## Project layout

```
src/
  main.js        UI entry point (screens, send/receive, settings)
  style.css      all styling (minimal, editorial; desktop + mobile)
  wallet.js      seed derivation, addresses (EVM / Bitcoin / Solana)
  vault.js       encrypted local vault (seed never leaves the device)
  chains.js      network definitions (mainnet only)
  tokens.js      token registry (stablecoins and major coins)
  market.js      price/candle data layer (own chart data, streaming ticks)
  market-api.js  OS Market API layer (candles, ticker, prices, analysis)
  agent.js       AI agent analysis logic (open, inspectable, no black box)
  aiwallet.js    AI Wallet UI logic
  customize.js   user customization (theme, sections, watchlist)
  security.js    lockout, warnings, security-center checks
  avatar.js      user avatar/photo handling (local only)
  i18n.js        interface strings, 17 languages
  foundation.js  foundation/donation info (voluntary only, zero fee)
  autolock.js    auto-lock on leaving / idle
  rotation.js    address helpers
test/            unit tests, one file per area (wallet, market, security, …)
docs/            API.md, AI-AGENT.md, DEVELOPMENT.md (this file)
scripts/         market API server, extension builder, icon/logo tools
extension/       browser-extension build
desktop/         Electron shell
android/ ios/    Capacitor mobile projects
brand/           logo and brand assets (symbol only, no name in the mark)
.github/         CI + platform-build workflows, issue/PR templates
```

## Platform builds

- **Web / PWA:** `npm run build`, then host `dist/` anywhere static.
- **Browser extension:** `npm run build:extension`, then load `extension/`
  as an unpacked extension in your browser's developer mode.
- **Desktop (Windows/macOS/Linux):** `npm run desktop` to run,
  `npm run dist:desktop` to package. Installers are unsigned until store /
  signing accounts exist.
- **Android:** `npm run cap:sync`, then open `android/` in Android Studio,
  or build a debug APK with `./gradlew assembleDebug` inside `android/`.
- **iOS:** `npm run cap:sync`, then open `ios/` in Xcode (macOS only).

GitHub Actions (`.github/workflows/platforms.yml`) builds the extension,
desktop installers, and a debug APK on every push to `main`; artifacts are
downloadable from the workflow run page. If a job fails, read its log —
the error is usually exact (Node version, missing native project, signing).

## Testing notes

- Tests use known test vectors and throwaway wallets only — never real
  funds, never a real seed phrase.
- Add or extend a test in `test/` for any change to derivation, vault,
  address handling, signing, market data parsing, or security checks.
- UI changes: check both a desktop-width and a phone-width viewport, and
  attach screenshots to the PR.
- The wallet is mainnet only, so there is no testnet to practise sends
  on. Verify send flows by unit tests and by reviewing the unsigned /
  review step — do not broadcast test transactions with real savings.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `Capacitor CLI requires NodeJS >= 24` | Install Node 24 LTS (`nvm use` reads `.nvmrc`) |
| `npm ci` fails on a clean clone | Delete `node_modules/` and retry; check Node version first |
| Chart/prices empty locally | Market endpoints need internet; check the browser console and [API.md](API.md) |
| Extension does not load | Re-run `npm run build:extension` and reload the unpacked extension |
| Android build cannot find `gradlew` | Run `npm run cap:sync` (or `npx cap add android` if `android/` is missing) |
| Desktop packaging asks for a token | Packaging locally needs no token; CI sets `GH_TOKEN` from the workflow secret |

## Sending your change

Fork → branch → commit → push → pull request, as described in
[CONTRIBUTING.md](../CONTRIBUTING.md#making-a-change-fork--branch--pull-request).
Keep PRs small and focused, complete the security/privacy checklist in the
PR template, and link the issue you are fixing.
