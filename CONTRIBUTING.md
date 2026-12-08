# Contributing

Thanks for helping make a wallet that anyone in the world can use — and that
nobody can control. Contributions of code, tests, docs, translations
(Bengali especially welcome), and security review are all valuable.

## Ground rules (non-negotiable)

These protect the project's core promise; PRs that break them will not merge:

- **Non-custodial always:** seed phrases/private keys never leave the user's
  device. No backend custody, no key upload, no "recovery service".
- **Zero wallet fee:** the wallet charges no fee. Never add a
  per-transaction fee, accrual, or background deduction. Foundation
  funding is voluntary donations only — invited warmly, never pushily,
  and gated until the multisig addresses are published.
- **No owner control:** no admin keys, remote config, kill switches, or
  fee-taking addresses.
- **No analytics/telemetry/tracking** and no user accounts.
- **Testnet-first** defaults and clear mainnet warnings stay.
- Never include a real seed phrase, private key, or password in an issue,
  PR, test, or commit. Use throwaway test wallets / known test vectors only.

## Development

```bash
npm ci
npm run dev     # local dev server
npm test        # unit tests — must pass
npm run build   # production build — must pass
```

- Keep dependencies minimal and pinned; justify any new dependency in the PR
  (supply-chain risk is a real risk for a wallet).
- Add/extend tests for derivation, vault, rotation, or signing changes.
- Keep the UI understandable for non-technical users; plain language wins.

## Pull requests

1. Fork, branch, make the change, run `npm test && npm run build`.
2. Describe what changed, why, and any security/privacy implications.
3. Link related issues. Expect public review; security-sensitive changes may
   need extra review or audit before merge.

## Reporting bugs / security issues

- Bugs: open an issue with steps to reproduce (testnet, throwaway wallet).
- Security vulnerabilities: report privately first — see SECURITY.md. Do not
  disclose publicly until maintainers have had a chance to fix.

## Governance

See GOVERNANCE.md. In short: open proposals/PRs, no special founder control,
and forking is always allowed under MIT.

## Translations

Interface strings live in `src/i18n.js`. English is the default and
Bengali is complete; other languages cover the core interface with
English fallback for long paragraphs. To improve or add a language, fill
in keys in `src/i18n.js` — the test suite checks core-key coverage and
that Bengali stays complete. Seed phrases always remain English BIP39.
