# OS Non-custodial Wallet Foundation (proposed)

> ⚠️ **Status: proposed — not yet legally registered.** This document
> describes the intended foundation and its transparency rules. It does not
> claim any legal status, charity registration, or tax treatment. Those must
> be set up properly, in a chosen jurisdiction, with legal advice, before
> donations are solicited as a foundation.

## Purpose: a security reserve, almost never spent

The foundation's fund is a **security reserve**. It is not an operating
budget and it is **almost never spent**. It exists for one reason: so that
when a genuinely new security threat arrives, the response can start
immediately. In Khokon's words, the fund is there "শুধু একবারে নতুন কোনো
সিকিউরিটি থ্রেড মোকাবেলার জন্য" — only to face a brand-new security threat,
such as:

1. **Quantum-computer hacking defence** — e.g. migrating users to
   post-quantum account types when chains support them, and the research
   and engineering that migration needs.
2. **AI-driven hacking and attack defence** — stronger technology against
   AI-powered phishing, impersonation, address poisoning and adaptive
   malware.
3. **Stronger security technology generally** — independent audits,
   transaction simulation / clear signing, hardware-wallet support.

See [SECURITY-ROADMAP.md](SECURITY-ROADMAP.md) for the honest technical
picture: today's chain signatures are not quantum-resistant, a wallet
cannot change a chain's cryptography, and nothing here is claimed to be
"quantum-proof" or "AI-proof". The reserve buys the ability to *respond*,
not immunity.

Routine costs (hosting a reference copy, education material, translations
including Bengali) are kept minimal and are secondary to the reserve
purpose; any non-emergency spending must be proposed and approved openly
under GOVERNANCE.md.

The foundation has **no control over users or their funds**. The wallet is
non-custodial and MIT-licensed (see DECENTRALIZATION.md); the foundation
cannot freeze, move, or tax anyone's coins, and cannot stop anyone
forking the code. **The wallet charges no fee at all** (Khokon's decision,
2026-12-08): users pay only each network's own fee to its
miners/validators.

## No wallet fee — voluntary donations only

- **The wallet takes zero fee** on every transaction, on every chain,
  testnet and mainnet alike. There is no per-transaction fee, no accrual
  ledger, and no deposit system anywhere in the code — a test asserts
  this (`WALLET_FEE_USD = 0` in
  [`src/foundation.js`](src/foundation.js)). The only fee a user ever pays
  is the network's own fee, to that chain's miners/validators.
- The foundation is therefore funded **only by voluntary donations**.
  If the wallet helps someone and they would like to support the
  security reserve, they are warmly welcome to donate — only if they
  wish, any amount, whenever they like. Donating is never required to
  use any part of the wallet, donors get no extra features or control,
  and the wallet must never nag, pressure, or dark-pattern anyone into
  donating. A quiet, friendly invitation in the Foundation view is the
  whole ask.
- Donations are gated until the multisig exists: the donation address
  config in `src/foundation.js` is intentionally empty, the donate
  action in the wallet is disabled, and the UI says donations are not
  open yet. No address may be invented or published before the real
  multisig is set up and announced.

## Donations

- Donations are **voluntary** — they are the foundation's only funding.
- Donations go to the foundation's **public multisig treasury** (below),
  never to a personal wallet of the founder.
- Every donation and every spend is visible on-chain
  by anyone, forever. That is the point: open books by design, not by
  promise.

### Public donation addresses

**Not set up yet — placeholders only. Do not send donations to any address
until the real multisig addresses are published here and announced.**

| Chain | Donation address |
|---|---|
| Bitcoin | `PLACEHOLDER — multisig address to be published` |
| Ethereum / EVM | `PLACEHOLDER — multisig (e.g. Safe) address to be published` |
| Solana | `PLACEHOLDER — multisig address to be published` |

When addresses are published, this table will include the multisig
threshold, the signers' public identities/keys, and explorer links.

## Treasury: multisig, no single controller

- Recommended: a **3-of-5 multisig** (e.g. a Safe on EVM, equivalent
  multisig on Bitcoin/Solana), with five independent signers from different
  places/roles, so **no single person — including the founder — can move
  donated funds alone.**
- Signer changes, threshold changes, and large spends are announced publicly
  before execution where practical.
- The founder is at most one signer of five, with no veto and no special
  rights over the treasury, the code, or users.

## Transparency & reporting

- All treasury addresses are public (above), so income and spending can be
  verified on-chain at any time.
- The foundation will publish a simple public report at least quarterly:
  donations received, spending by category (security-threat
  response, audits, post-quantum migration, education, infrastructure),
  and current reserve balances — with transaction links. In a normal
  quarter the expected spending is **zero**: the reserve is left untouched
  unless a new security threat requires it.
- Reports and decisions live in this repository (or a linked public repo),
  so the history is open and forkable like the code.

## What the foundation is not

- Not a custodian: it never holds user funds or keys.
- Not a company selling the wallet: the software is free and MIT-licensed.
- Not able to change the rules for existing users: anyone who disagrees with
  the foundation can ignore it, fork the wallet, and lose nothing.
