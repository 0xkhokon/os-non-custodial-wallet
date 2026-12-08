# Security Roadmap — quantum & AI threats, honestly

This document explains what this wallet can and cannot do about two future
threats: **quantum-computer hacking** and **AI-driven hacking/attacks**. It
also explains what the foundation's security reserve (FOUNDATION.md) is for.

> ⚠️ **No wallet is "quantum-proof" or "AI-proof", and this one does not
> claim to be.** Anyone who promises that today is selling something. What
> follows is the honest picture and the plan.

## The honest starting point

- Today's Bitcoin, EVM (Ethereum/Polygon/BNB Chain/Arbitrum/Base) and Solana
  signatures — ECDSA (secp256k1) and EdDSA (ed25519) — are **not
  quantum-resistant**. A large, fault-tolerant quantum computer running
  Shor's algorithm could, in principle, derive a private key from an exposed
  public key. No such machine is publicly known to exist today, and
  timelines are uncertain, but the direction of travel is clear.
- **A wallet cannot change a chain's cryptography.** Signature schemes are
  decided by each blockchain's protocol and its community, not by wallet
  software. If/when a chain adopts post-quantum signatures or post-quantum
  account types, this wallet's job is to support them quickly and help users
  migrate — that migration work is exactly what the reserve exists to fund.
- Hash functions (SHA-256, Keccak) are much less affected: Grover's
  algorithm only halves their effective strength, which current sizes
  mostly absorb. The exposed-public-key problem is the serious one.
- AI does not break the mathematics either. AI makes **social engineering**
  cheaper and better: fake support chats, voice/video impersonation,
  personalised phishing, address-poisoning at scale, and malware that adapts.
  The defence is mostly user-facing warnings, verification habits, and
  transaction checks — not new cryptography.

## What already helps today (in this wallet)

1. **Address rotation / no reuse.** Every Receive open shows a fresh
   address. On Bitcoin, an unspent address only reveals a *hash* of the
   public key; the public key itself is exposed when you spend. Never
   reusing addresses — and moving change to a fresh address, as this wallet
   does — limits how much public-key material is ever exposed, which is
   also the standard pre-quantum hygiene. (Rotation also helps privacy; see
   README for its limits. It does not prevent hacking by itself.)
2. **Local signing only.** Keys are derived and transactions signed on the
   user's device. There is no server holding keys for an attacker — quantum,
   AI, or human — to breach.
3. **Encrypted vault.** The seed is stored only as AES-GCM ciphertext under
   a password-derived key (PBKDF2, 600,000 iterations). AES-256 remains
   strong even against Grover-style attacks.
4. **Confirmation screen.** Every send shows network / from / to / amount /
   fees before signing, and mainnet use carries a real-funds warning.
5. **Open source.** Anyone can audit the code, fork it, and verify the build
   they run. There is no wallet fee, telemetry, or owner control
   (DECENTRALIZATION.md).

## Planned work (funded by the donation-funded security reserve when needed)

The reserve is **almost never spent**. It exists so that when a genuinely
new security threat arrives, the work below can start immediately instead of
waiting for fundraising:

1. **Post-quantum migration support.** Track each supported chain's
   post-quantum roadmap (e.g. account-abstraction / new signature types on
   EVM chains, any Bitcoin soft-fork proposals, Solana's signature work).
   When a chain ships a post-quantum account type, add support, write a
   migration guide (including in Bengali), and warn users whose public keys
   are already exposed to move funds.
2. **Independent security audits** before any mainnet recommendation, and
   re-audits after major changes.
3. **Anti-phishing / AI-scam defences:**
   - address-poisoning warnings (recipient looks like a look-alike of an
     address you used before — check the full address, not just the ends);
   - first-time-recipient and unusually-large-amount warnings;
   - clear in-wallet reminders that no support team, AI or human, will ever
     ask for a seed phrase.
4. **Transaction simulation / clear signing:** show in plain language what a
   transaction will actually do before signing, especially for contract
   interactions, so a malicious prompt or website cannot trick a user into
   signing something different from what they see.
5. **Anomaly alerts (local only):** optional on-device warnings for unusual
   patterns (e.g. a send right after importing a seed on a new device).
   No telemetry leaves the device — alerts are computed locally or not at all.
6. **Stronger local protection options:** hardware-wallet support, and
   reviewing vault KDF parameters as hardware (and attack tooling) improves.

## What users should do meanwhile

- Never reuse addresses; let the wallet rotate them.
- Keep the seed phrase on paper, offline. Never type it into a website,
  chat, or AI assistant — including one that sounds exactly like support.
- Verify recipient addresses in full, from a trusted source, especially
  when an AI or a stranger supplied them.
- Prefer running your own copy of this wallet and verifying releases
  (DECENTRALIZATION.md).
- Stay on testnets with this unaudited v0.1; do not store large funds here.

## What we will never claim

- Not "quantum-proof", not "AI-proof", not "unhackable", not "untraceable".
- The reserve does not buy immunity from future threats; it buys the ability
  to **respond** — audits, migration, and stronger technology — when a new
  threat becomes real. That is the whole purpose of the reserve, funded
  only by voluntary donations (the wallet itself charges no fee) and
  otherwise left untouched.
