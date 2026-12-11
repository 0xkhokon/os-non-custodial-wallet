# Security Policy

## Status — honest first

OS Non-custodial Wallet is **unaudited** software, mainnet only, real
funds. **No wallet is unhackable** — not this one, not any other. Anyone
who promises that is lying or selling something. What good security does
is stack independent layers so an attacker must break several at once,
and make the common attacks (guessing, phishing, clipboard swaps,
address poisoning, AI scams) fail or get caught before signing.

If your **seed phrase or password is compromised, your funds are lost**
and nobody — not the maintainer, not the foundation — can recover them.
That is what non-custodial means.

Start with small amounts. Do not store large funds here until an
independent security audit has been done.

## Threat model

### Ordinary hackers / malware

- **Vault theft + password guessing:** the stored vault is
  AES-GCM-256 with PBKDF2-HMAC-SHA256 at 600,000 iterations (OWASP
  recommended), random salt and IV. A copied vault still needs the
  password, and every guess is expensive. Use a long passphrase
  (12+ characters) — the wallet shows a strength meter when you set or
  change it. Failed unlocks trigger an exponential lockout
  (5s → 15s → 45s → … capped at 15 minutes).
- **Argon2id:** WebCrypto has no Argon2. Adding a WASM Argon2
  dependency would grow the trusted code base and supply-chain surface,
  so PBKDF2-600k is kept deliberately. Revisit if WebCrypto ships a
  memory-hard KDF.
- **Clipboard hijack:** malware swaps a copied address for the
  attacker's. The send screen and confirmation warn you to compare the
  first and last characters after pasting.
- **Address poisoning:** attackers plant lookalike addresses (same
  start/end) in your history. Before signing, the wallet warns on
  lookalikes of your own addresses, on sending to your own address
  (reuse), and on EVM addresses without an EIP-55 checksum.
- **Large sends:** sending at least half your shown balance gets an
  extra confirmation warning.
- **Session exposure:** auto-lock on leaving (close/reload/background)
  plus an idle timer (1/5/15/30 minutes, default 5) clears the
  decrypted seed from memory. Decrypted byte buffers are wiped
  best-effort; JavaScript strings cannot be reliably wiped, which is
  one more reason to lock early and often.
- **Seed handling:** the seed is never logged, never stored in
  plaintext, never sent anywhere. Signing is local. There is no
  server, account, analytics or tracking to breach.

### AI-driven hacking and AI scams

AI makes phishing cheaper and more convincing: fake support agents,
deepfake voices/videos of "the founder", giveaway scams, and
personalized messages in your own language. Defenses here are mostly
about removing the handles AI scams need:

- The AI Wallet assistant runs **locally with open, visible rules**. It
  will **never ask for your seed phrase or password** — that warning is
  shown in the agent screen and Security Center. Anyone or any AI
  asking for them is a thief, whatever they claim.
- No support team, no verification step, no giveaway exists for this
  wallet. There is nobody legitimate who needs your seed.
- Address checks and large-send warnings above exist because AI scams
  end with you pasting an attacker's address — the wallet makes that
  moment loud.
- Open source: AI can also find bugs faster. The counterweight is that
  everyone can read, audit and fix this code, and the foundation
  reserve (below) exists to fund audits.

### Quantum computers

Honest physics, not marketing:

- A large fault-tolerant quantum computer running Shor's algorithm
  could derive a private key from an **exposed public key**.
  Bitcoin, Ethereum/EVM and Solana signatures today are **not
  post-quantum**, and **no wallet can change chain cryptography**.
  Any wallet claiming quantum-proof funds on these chains today is
  misleading you.
- What helps now, honestly: an address that has never spent does not
  expose its public key on-chain (for Bitcoin, only its hash);
  spending exposes the key. This wallet deliberately uses **one main
  address per network** (so balances and gas stay in one place and
  sending is simple), which means that address's public key is exposed
  once it has sent. That is a usability/security trade-off chosen
  openly, not hidden: if quantum attacks ever become practical, funds
  on any exposed-key address on these chains — in any wallet — would
  need to move, which is what the migration roadmap below is for.
- Roadmap: when chains adopt post-quantum signatures (or hybrid
  schemes), this wallet will add them and provide a migration path —
  move funds from old addresses to post-quantum addresses before
  quantum attacks are practical. The foundation security reserve
  exists to fund exactly this kind of migration and the audits around
  it.

## Security Center

Settings → Security Center shows a checklist score built only from
facts the wallet can verify locally: encrypted vault,
auto-lock on leave, idle timer, offline backup confirmation, and
password strength (checked when you set/change it — the password
itself is never stored). It also carries the quantum, AI-scam and
clipboard warnings in plain language (English and Bengali).

## Foundation security reserve

The proposed foundation keeps a reserve, funded only by voluntary
donations (zero wallet fee), that is almost never spent. It exists to
respond to brand-new threats — quantum-computer hacking, AI-driven
attacks — by funding post-quantum migration, independent audits, and
security education, including in Bengali. Donations are not open until
public multisig addresses are published; do not send funds to any
address claiming to be this project.

## Your responsibilities

- Write your seed phrase on paper, store it offline, away from photos,
  chats and cloud notes. Never share it. Never type it into a website
  someone sent you.
- Use a strong, unique, long wallet password.
- Verify every recipient address character by character before signing.
- Run your own copy of the code (clone, review, build) instead of
  trusting a hosted copy; keep device and browser malware-free.
- For large amounts, use a hardware wallet and wait for an audit.

## Repository security — open proposals, protected merges

Anyone may fork this project, open issues, and propose updates by pull
request — no permission needed. Merging is the protected step: nobody,
including the owner, should be able to merge into `main` alone or push
to it directly. The layers are:

- **Branch protection on `main`** (GitHub settings): pull request
  required, at least one approving review (Code Owners review for
  security-critical paths, see `.github/CODEOWNERS`), required status
  checks (CI + CodeQL) green, signed commits, no force pushes, and no
  bypass for admins.
- **CodeQL** static analysis on every push/PR and weekly
  (`.github/workflows/codeql.yml`).
- **Dependabot** weekly dependency-update PRs
  (`.github/dependabot.yml`) — reviewed by a human, never auto-merged.
- **Secret scanning + push protection** (GitHub settings) to block
  committed secrets before they land.
- **Maintainer account security:** 2FA required for write access.

Full checklist, including the one-time GitHub settings a maintainer
must switch on: [docs/REPOSITORY-SECURITY.md](docs/REPOSITORY-SECURITY.md).

This protects the code supply chain; it does not make the wallet
audited or unhackable. Verify you are on the real repository, review
the code, and build your own copy for real funds.

## Reporting a vulnerability

**Do not open a public issue for a vulnerability.** Report privately
first, so a fix can ship before attackers learn about it:

1. Preferred: GitHub private vulnerability reporting —
   <https://github.com/0xkhokon/os-non-custodial-wallet/security/advisories/new>
   (Security tab → Report a vulnerability).
2. Or contact the maintainer (Khokon) privately through a channel you
   already trust. Beware impersonators: nobody legitimate will ever ask
   for your seed phrase or password.

Include: what the issue is, affected version/commit and platform, steps
to reproduce with a **throwaway test wallet**, and the impact you
believe it has. Never include a real seed phrase, private key or
password.

Please give maintainers a reasonable chance to fix and release before
public disclosure (coordinated disclosure). Reporters who follow this
will be credited in the release notes unless they prefer anonymity.
There is no paid bug-bounty programme at this time — do not trust
anyone claiming to run one for this project.

## Supported versions

Only the latest release on the main branch is supported. Security fixes
land on `main` first; users should update promptly and verify they are
running code from the real repository.
