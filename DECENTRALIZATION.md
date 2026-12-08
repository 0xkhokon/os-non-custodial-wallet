# Decentralization & "the owner cannot control it"

OS Non-custodial Wallet is designed so that **no one — not the founder, not
the foundation, not a server operator — can control your funds, freeze your
wallet, or move your coins.** This document explains how that works, what we
audited in the code, and the honest limits.

## How it works

- **No server.** The wallet is static files (HTML/CSS/JS) that run entirely
  in your browser. There is no backend, no user account, no database.
- **No custody.** Your 24-word seed phrase is generated on your device,
  shown once, and stored only as AES-GCM ciphertext in your browser's
  `localStorage`, encrypted with your password. It is never transmitted
  anywhere. Private keys are derived and transactions are signed locally.
- **No owner keys, no admin, no kill switch.** The code contains no admin
  key, no remote configuration, no feature flags controlled by anyone, and
  no upgrade mechanism. **The wallet charges no fee at all** — network
  fees go to miners/validators of each chain, never to this project.
  There is no fee, accrual ledger, or deposit system in the code (a test
  asserts `WALLET_FEE_USD = 0`); the foundation is funded only by
  voluntary donations, gated until its multisig addresses are published
  (FOUNDATION.md).
- **No analytics or telemetry.** Nothing phones home. The only network calls
  are the public chain RPC/API calls needed to show balances and broadcast
  transactions you signed (listed below).
- **MIT license.** Anyone in the world may use, copy, modify, fork, self-host
  and redistribute this wallet, forever, without asking permission. If the
  original maintainers disappeared tomorrow, the wallet would keep working
  and anyone could continue it.

## Code audit (2026-12-08, pre-release)

We grepped and inspected the full source (`src/`, `index.html`) for backend
calls, analytics/telemetry, admin/owner keys, remote config, kill switches,
fee-taking addresses, cookies, `eval`/remote code loading, and beacons.

**Findings: no owner-control surface found.**

- No analytics/telemetry SDKs, no cookies, no `sendBeacon`, no remote code.
- The only hardcoded addresses in the repo are well-known public test
  vectors in `test/wallet.test.js` (from the public Hardhat/BIP84 test
  mnemonic `abandon … about`) — they receive nothing and control nothing.
- Local storage holds only: the encrypted vault and non-secret address
  rotation counters.
- The only external endpoints are public chain infrastructure:

  | Purpose | Endpoint |
  |---|---|
  | EVM RPC (Sepolia, Ethereum, Polygon, BNB Chain, Arbitrum, Base) | `*-rpc.publicnode.com` |
  | Bitcoin API (balance/UTXO/fee/broadcast) | `blockstream.info` / `blockstream.info/testnet` |
  | Solana RPC | `api.devnet.solana.com`, `api.mainnet-beta.solana.com` |
  | Block explorers (links only) | Etherscan, Polygonscan, BscScan, Arbiscan, Basescan, Blockstream, Solana Explorer |

  These are replaceable: edit `src/wallet.js` / `src/chains.js` to point at
  your own node or any other provider, then rebuild.

## Run it without trusting anyone

```bash
git clone https://github.com/<github-username>/os-non-custodial-wallet.git
cd os-non-custodial-wallet
npm ci
npm test          # verify behaviour
npm run build     # produces dist/ — plain static files
npm run preview   # or serve dist/ with any static host
```

- **Self-host** `dist/` on your own domain/server, or open it from local
  files. After building, the app itself works offline; only balance checks
  and broadcasting need network access to a chain RPC/API.
- **IPFS:** the static build can be pinned to IPFS and accessed by content
  hash, so the exact code you reviewed is the code that runs.
- **Verify a release:** compare the checksum of a downloaded release/build
  against the checksum published with that release, and/or rebuild from the
  tagged source commit yourself and compare. Trust the code you can read,
  not a website.

## Honest limits

Decentralization here means *no one can control your funds or stop you using
the software*. It does not magically remove every trust assumption:

1. **Future code:** whoever controls a GitHub repo can change future code and
   releases. That cannot touch funds in existing wallets (your seed never
   left your device, and old versions keep working), but it is why you
   should verify releases/checksums, review updates, and remember you can
   always fork. A hosted website operator could serve modified code — for
   serious use, run your own verified copy.
2. **RPC/API providers** can see your IP address and the addresses you query,
   and could refuse service or return wrong data. They cannot steal funds
   (they never see keys), and you can switch providers or run your own node.
3. **Your device:** malware, a compromised browser, phishing copies, a weak
   password with a stolen vault, or sharing your seed phrase can still lose
   your funds. No wallet design fixes that.
4. **Unaudited:** v0.1 has not had an independent security audit. Testnet
   first; do not store large funds yet.
5. **Foundation reserve** is separate from users' funds: the wallet
   charges no fee, donations are purely voluntary (gated until the
   multisig exists), and the foundation (see FOUNDATION.md) has no
   control over the software's users
   or their funds — only over the reserve itself, via a public multisig
   once set up. The reserve is almost never spent; it exists to respond to
   new security threats such as quantum-computer and AI-driven hacking
   (SECURITY-ROADMAP.md).
