<div align="center">

<img src="brand/logo-512.png" alt="OS Non-custodial Wallet logo" width="160" height="160" />

# Open Source Non-custodial Wallet

**OS Non-custodial Wallet — Your keys. Your coins.**
<br />
আপনার চাবি, আপনার কয়েন।

A free, open-source, **non-custodial multichain wallet**. One seed phrase
controls your Bitcoin, EVM and Solana accounts. No backend, no account,
no analytics, no tracking — keys are derived and transactions are signed
locally on your device, and your seed phrase never leaves it.

[![License: MIT](https://img.shields.io/badge/License-MIT-002d2a?style=flat-square)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.1.0-002d2a?style=flat-square)](package.json)
[![Chains](https://img.shields.io/badge/chains-Bitcoin%20%7C%20EVM%20%7C%20Solana-002d2a?style=flat-square)](#chains-and-networks)
[![Platforms](https://img.shields.io/badge/platforms-Web%20%7C%20Mobile%20%7C%20Desktop%20%7C%20Extension-002d2a?style=flat-square)](#platforms)
[![Languages](https://img.shields.io/badge/languages-17-002d2a?style=flat-square)](#languages)
[![Wallet fee](https://img.shields.io/badge/wallet%20fee-zero-002d2a?style=flat-square)](#foundation-and-donations)

[Features](#features) ·
[Chains](#chains-and-networks) ·
[Quick start](#quick-start) ·
[Security](#security-model) ·
[Decentralization](#open-source--decentralized--even-the-owner-cannot-control-it) ·
[Foundation](#foundation-and-donations) ·
[Roadmap](#roadmap) ·
[Contributing](#contributing--governance)

</div>

> ⚠️ **Unaudited software — mainnet only.** This wallet has not been
> security-audited and works on mainnet only, with real funds. Start with
> small amounts and do not store large funds here. Anyone who gets your seed phrase or
> password controls your funds completely. If you lose your seed phrase,
> nobody can recover your funds.

<div align="center">
  <img src="brand/social-preview.png" alt="OS Non-custodial Wallet — Your keys. Your coins." width="820" />
</div>

## Why this wallet?

|  |  |
|---|---|
| 🔑 **Truly non-custodial** | Your seed phrase is created and kept only on your device. There is no server, no account, no custody and no admin key — **even the owner cannot control it or your funds**. |
| 🌐 **Multichain, one seed** | Bitcoin, EVM chains (Ethereum, Polygon, BNB Chain, Arbitrum, Base) and Solana, all derived from a single 24-word BIP39 seed phrase. |
| 👛 **One address per network** | Receive always shows your single main address for the network — it never changes, so gas and balances stay in one place. |
| 💸 **Zero wallet fee** | The wallet takes nothing on any transaction, on any chain. You only pay each network's own fee to its miners/validators. |
| 🌍 **17 languages** | English by default, plus Bengali, Arabic, Hindi, Chinese, Japanese and more — including right-to-left support. |
| 📱 **Every platform** | Web / PWA, mobile app (Android & iOS), PC software (Windows, macOS, Linux) and a browser extension, from one codebase. |
| 🔓 **Free & open source** | MIT licensed. Anyone in the world can use, copy, modify, fork and self-host it. |

বাংলায় সংক্ষেপে: এটা সম্পূর্ণ ওপেন সোর্স ও ডিসেন্ট্রালাইজড ওয়ালেট। মালিকও
আপনার টাকা নিয়ন্ত্রণ করতে পারবে না — কোনো সার্ভার নেই, seed phrase শুধু
আপনার ডিভাইসেই থাকে, প্রতি নেটওয়ার্কে একটাই স্থায়ী অ্যাড্রেস, কোনো ফি নেই, আর
পৃথিবীর যে কেউ এটা নিজে চালাতে বা ফোর্ক করতে পারবে।

## Features

- **Create** a new wallet (24-word BIP39 mnemonic, 256-bit entropy, shown
  once with a write-it-down confirmation) or **import** an existing seed
  phrase (validated; invalid phrases are rejected). Import accepts both
  24-word and 12-word phrases, so existing wallets still restore.
- **Encrypted vault**: the mnemonic is encrypted with your password using
  WebCrypto AES-GCM-256 + PBKDF2-HMAC-SHA256 (600,000 iterations, random
  salt and IV) and stored only in your browser's `localStorage`. Wrong
  passwords fail cleanly.
- **Auto-lock, no manual lock/remove buttons:** the wallet locks itself
  whenever you leave it — closing or reloading the page, navigating away,
  or backgrounding the tab/app clears the decrypted seed from memory, and
  coming back always requires your password. The encrypted vault stays in
  browser storage (auto-lock never deletes it); to remove a wallet from a
  device, clear this site's browser storage yourself — you will need your
  seed phrase to restore.
- **One receive address**: Receive always shows the single main address per network (index 0); it never rotates, so token balances and gas stay together. Funds sent to addresses shown by older versions still appear in balances.
- **Send** native coin on every chain, with address validation, balance
  and network-fee checks, and an explicit confirmation screen (network /
  from / to / amount / network fee) before local signing. Transaction
  hash + explorer link after sending.
- **Zero wallet fee:** the wallet takes nothing on any transaction, on
  any chain.
- **Multi-language interface:** English by default, with a language
  selector persisted on-device — see [Languages](#languages).
- Receive QR codes and copy buttons for every address.
- **AI Wallet (fully open-source agent):** chat with a transparent
  data-analysis assistant — ask about a coin, your portfolio or market
  mood; get token analysis cards (price, 24h, RSI, trend, risk score),
  opportunities and trade proposals grounded in live multi-source market
  data and your real balances. Every rule is visible in the code (no
  black box), you own the agent and your keys, every trade needs your
  confirmation, and paper mode lets you practice. Customize theme, home
  layout, watchlist and agent parameters (RSI/MA/EMA/risk), and
  export/import your settings as JSON. See
  [docs/AI-AGENT.md](docs/AI-AGENT.md) for the honest architecture,
  current limits (no live swap execution yet) and roadmap.

## Chains and networks

| Chain | Networks (default first) | Derivation path | Balance / receive / send |
|---|---|---|---|
| **Bitcoin** | **Bitcoin mainnet** | BIP84 `m/84'/0'/0'/0/i` (native SegWit, `bc1…`) | ✅ / ✅ / ✅ (UTXO selection, fee estimate, local signing, Esplora broadcast) |
| **EVM** | **Ethereum**, Polygon, BNB Chain, Arbitrum, Base (all mainnet) | `m/44'/60'/0'/0/i` | ✅ / ✅ / ✅ (ETH, POL, BNB) |
| **Solana** | **Solana mainnet** | SLIP-0010 ed25519 `m/44'/501'/i'/0'` | ✅ / ✅ / ✅ (SOL) |

Mainnet only — every network is a mainnet, and sending always shows a
visible "real funds" warning. Public
RPC / API endpoints are used (PublicNode for EVM, Blockstream Esplora for
Bitcoin, Solana public RPC); explorers are linked per network. Note that
public RPC providers can see your IP address and the addresses you query
— run your own node or use a VPN/Tor if that matters to you.

## Privacy notes

Receive uses one main address per network. That is simple and keeps gas with your tokens, but payments to the same address are linkable on-chain — this wallet does not claim anonymity. Protection from hacking comes from keeping your seed phrase and password secret. Older versions showed rotating addresses; funds on those are still scanned and spendable.

Restore note:
avoid clicking Receive excessively without actually receiving. If you
generate very many unused addresses and later restore the seed in another
wallet, standard gap-limit wallets (typically 20) might miss funds sent
to far-out addresses beyond their scan range. This wallet scans all
locally tracked indices plus a gap of 20 beyond them.

Only non-secret metadata is stored locally: the encrypted vault and the
rotation counters (how many addresses have been shown per chain). Losing
the counters only means rescanning from index 0 — funds are never lost,
because every address is re-derivable from the seed phrase.

## Platforms

The same wallet runs everywhere (see [PLATFORMS.md](PLATFORMS.md) for the
full matrix, build commands and store notes):

| Platform | How |
|---|---|
| **Web / PWA** | `npm run build`, host `dist/`; installable on phones (Add to Home Screen), offline app shell, RPC never cached |
| **Browser extension** | Chrome / Edge / Brave / Firefox, Manifest V3 — `npm run build:extension`, load `extension/` unpacked. Minimal permissions: `storage` + the exact public RPC/API domains only |
| **Mobile app** | Android & iOS via Capacitor — projects in `android/` and `ios/`; `npm run cap:sync`, then Android Studio / Xcode. Store accounts and signing are still to be set up |
| **PC software** | Windows / macOS / Linux via Electron — `npm run desktop` to run, `npm run dist:desktop` to package installers |

## Quick start

```bash
git clone https://github.com/0xkhokon/os-non-custodial-wallet.git
cd os-non-custodial-wallet
npm install
npm run dev        # development server (Vite prints the local URL)
npm test           # automated tests (vault, derivation, rotation, signing)
npm run build      # production build into dist/
npm run preview    # preview the production build
```

Requires Node.js 24 LTS (see `.nvmrc`; the Capacitor mobile CLI needs Node 24). The built app is static
files — host `dist/` anywhere, or just run it locally.

### Self-host (recommended for real use)

```bash
git clone https://github.com/0xkhokon/os-non-custodial-wallet.git
cd os-non-custodial-wallet
npm ci && npm test && npm run build
# serve dist/ with any static host, your own server, or pin it to IPFS
```

For real use, prefer running your own copy over trusting a hosted one.
After building, the app works offline except for balance checks and
broadcasting signed transactions via a chain RPC/API (replaceable with
your own node — see [DECENTRALIZATION.md](DECENTRALIZATION.md)).

## Security model

- Seed phrase generated with a CSPRNG (`ethers.Wallet.createRandom`) and
  shown once. It is stored only as AES-GCM ciphertext (see above).
- Signing is always local: EVM via ethers, Bitcoin via @scure/btc-signer,
  Solana via @solana/web3.js. Only signed transactions / address queries
  go to public RPCs and APIs.
- No backend, no analytics, no tracking, no remote code at runtime
  beyond the chain RPC/API calls you initiate.
- Threats this does **not** protect against: malware or a compromised
  browser on your device, a weak password combined with a stolen vault
  file, phishing copies of this wallet, and you sharing your seed
  phrase. Use a strong unique password, verify the code you run, and
  keep the seed on paper offline.

See [SECURITY.md](SECURITY.md) for reporting issues, and
[SECURITY-ROADMAP.md](SECURITY-ROADMAP.md) for the quantum/AI threat
picture. Short version: today's chain signatures (ECDSA/EdDSA) are **not**
quantum-resistant and a wallet cannot change a chain's cryptography —
this wallet does not claim to be "quantum-proof" or "AI-proof". Address
rotation/no-reuse limits public-key exposure, signing is local, and the
foundation reserve — funded only by voluntary donations — exists to fund
audits and post-quantum migration when chains support it.

## Open source & decentralized — even the owner cannot control it

This wallet is **free and open source (MIT)** so anyone in the world can
use, copy, modify, fork and self-host it themselves. It is built so that
**even the owner/founder cannot control it or your funds**: there is no
server, no account, no custody, no admin key, no kill switch, and no
analytics. Your seed phrase is created and kept only on your device; if
the maintainers disappeared, your wallet would keep working and anyone
could continue the project. See [DECENTRALIZATION.md](DECENTRALIZATION.md)
for the code audit, how to verify/self-host (including IPFS), and honest
limits.

## Foundation and donations

A **foundation** (proposed, not yet legally registered) will hold a
**security reserve** in a public multisig treasury that everyone can see
on-chain. It is **almost never spent**: only to respond to brand-new
security threats, such as quantum-computer hacking, AI-driven
hacking/attacks, and the stronger security technology needed against
them (audits, post-quantum migration, education).

The foundation is funded **only by voluntary donations** — there is no
wallet fee of any kind. If this wallet helps you and you would like to
support that work, you are warmly welcome to donate, only if you wish;
donating is never required, every feature is free for everyone, and
nobody will nag you.

> ⚠️ Donation addresses are **not set up yet** (empty placeholders in
> `src/foundation.js`, donate action gated/disabled) — beware fake
> donation addresses. Do not send funds to any address claiming to be
> this foundation until the multisig addresses are published here and in
> [DONATIONS.md](DONATIONS.md).

See [FOUNDATION.md](FOUNDATION.md), [DONATIONS.md](DONATIONS.md),
[GOVERNANCE.md](GOVERNANCE.md) and
[SECURITY-ROADMAP.md](SECURITY-ROADMAP.md).

## Languages

English is the default interface language. A selector in the header
switches language instantly and remembers your choice on-device
(`src/i18n.js`); Arabic, Persian and Urdu render right-to-left.

| Language | Coverage |
|---|---|
| English | Complete (default) |
| বাংলা Bengali | Complete |
| العربية Arabic (RTL), हिन्दी Hindi, 中文 Chinese, 日本語 Japanese, فارسی Persian (RTL), Bahasa Indonesia, Español Spanish, Français French, Português Portuguese, Русский Russian, اردو Urdu (RTL), Türkçe Turkish, 한국어 Korean, Deutsch German, Tiếng Việt Vietnamese | Core interface (navigation, buttons, labels, send / receive / foundation screens); longer explanatory paragraphs fall back to English until native-speaker translations are contributed |

Seed phrases always stay in **English** (the universal BIP39 wordlist),
whatever interface language you choose — that is what makes recovery in
any other wallet possible. Translation contributions are very welcome:
add/extend your language in `src/i18n.js` (see
[CONTRIBUTING.md](CONTRIBUTING.md)).

## Brand

The logo and its colour variants for light, dark and monochrome use live
in [`brand/`](brand/) — see [brand/README.md](brand/README.md) for the
files and usage notes.

<div align="center">
  <img src="brand/logo-color-variants.png" alt="Logo colour variants" width="640" />
</div>

## Roadmap

- [ ] ERC-20 / SPL token balances and sends
- [ ] Multiple accounts and address labels
- [ ] Transaction history per chain
- [ ] Hardware-wallet support
- [ ] Independent security audit before any mainnet recommendation
- [ ] Foundation multisig setup and publishing its donation addresses
      (donations are voluntary only; the wallet itself charges no fee)
- [ ] App-store releases (mobile) and signed desktop installers
- [ ] Post-quantum account support when chains ship it; anti-phishing /
      address-poisoning warnings and transaction simulation
      (see [SECURITY-ROADMAP.md](SECURITY-ROADMAP.md))

## Contributing & governance

**Anyone can update this project — no permission or invitation needed.**
Fork it, make your change on a branch, and open a pull request:

```bash
git clone https://github.com/<your-username>/os-non-custodial-wallet.git
cd os-non-custodial-wallet
npm ci
npm run dev        # run it locally
npm test           # tests must pass
npm run build      # build must pass
```

- New here? Pick a
  [good first issue](https://github.com/0xkhokon/os-non-custodial-wallet/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22)
  or a
  [help wanted issue](https://github.com/0xkhokon/os-non-custodial-wallet/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22).
  Code, tests, docs, design, and translations are all welcome.
- Full guide: [CONTRIBUTING.md](CONTRIBUTING.md) ·
  Dev setup: [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) ·
  Conduct: [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)

Proposing is open to everyone; **merging is protected** — `main`
requires a pull request, review, and green CI/CodeQL, with no direct
pushes and no bypass, so nobody (including the owner) can merge alone
or sneak code in. See [docs/REPOSITORY-SECURITY.md](docs/REPOSITORY-SECURITY.md)
and [SECURITY.md](SECURITY.md) (vulnerabilities: report privately,
never in a public issue).

Governance is open (public proposals/PRs, no special founder control) —
see [GOVERNANCE.md](GOVERNANCE.md). Publishing steps for maintainers:
[PUBLISHING.md](PUBLISHING.md). Forking is always allowed under MIT.

## Disclaimer

This software is provided "as is", without warranty of any kind. It has
**not been security-audited**; it is mainnet only, so start with small
amounts and never store funds
you cannot afford to lose. You are solely responsible for your seed
phrase, your password and your transactions. Nothing here is financial
advice.

## License

MIT — see [LICENSE](LICENSE). Free and open source, forever.

<div align="center">

**No face. No name. Only code.**

</div>
