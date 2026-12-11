# Contributing

**Anyone can update this project. You do not need permission, an invitation,
or approval from the owner to start.**

This is a free, open-source (MIT) wallet that anyone in the world can use,
copy, improve, and fork — and that nobody can control. If you see a bug, a
missing translation, a confusing screen, or a feature worth adding, you are
welcome to fix it yourself and open a pull request.

Code, tests, documentation, translations (Bengali especially welcome),
design, accessibility, and security review are all valuable contributions.
Small, focused pull requests are the easiest to review and merge.

- **New here?** Start with a
  [good first issue](https://github.com/0xkhokon/os-non-custodial-wallet/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22)
  or a
  [help wanted issue](https://github.com/0xkhokon/os-non-custodial-wallet/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22).
- **Full dev setup:** [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)
- **Found a bug?** Open an issue with the bug-report template.
- **Found a security vulnerability?** Do **not** open a public issue —
  report it privately first, see [SECURITY.md](SECURITY.md).

## Ways to contribute

| Area | Where to start |
| --- | --- |
| Bug fixes | Issues labelled `bug`; reproduce with a throwaway wallet only |
| Features | Open a feature-request issue first for anything large, then PR |
| Translations | `src/i18n.js` — see [Translations](#translations) below |
| Documentation | `README.md`, `docs/`, and the root `*.md` guides |
| Tests | `test/` — every behaviour change should come with a test |
| Design / UX | `src/main.js`, `src/style.css` — plain language, mobile + desktop |
| Market data / chart | `src/market.js`, `src/market-api.js`, `docs/API.md` |
| AI agent | `src/agent.js`, `src/aiwallet.js`, `docs/AI-AGENT.md` |
| Platforms | `extension/`, `desktop/`, `android/`, `ios/`, `.github/workflows/` |
| Security review | Read [SECURITY.md](SECURITY.md) and [DECENTRALIZATION.md](DECENTRALIZATION.md); report findings privately |

You do not have to ask before working on an open issue — just comment that
you are picking it up so two people do not duplicate the same work. For a
large change, open an issue first so the approach can be discussed in public
before you invest a lot of time.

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
- **Mainnet-only** networks and clear real-funds warnings stay.
- Never include a real seed phrase, private key, or password in an issue,
  PR, test, or commit. Use throwaway test wallets / known test vectors only.

## Setup

You need **Node.js 24 LTS** (the Capacitor CLI used for the mobile builds
requires Node 24; see `.nvmrc`) and Git.

```bash
# 1. Fork the repo on GitHub (button at the top-right of the repo page), then:
git clone https://github.com/<your-username>/os-non-custodial-wallet.git
cd os-non-custodial-wallet
git remote add upstream https://github.com/0xkhokon/os-non-custodial-wallet.git

# 2. Install dependencies exactly as locked
npm ci

# 3. Run it
npm run dev        # local dev server (Vite prints the local URL)

# 4. Verify before you push
npm test           # unit tests — must pass
npm run build      # production build — must pass
```

More detail — project layout, every npm script, extension/desktop/mobile
builds, and troubleshooting — is in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

> ⚠️ **Mainnet only, real funds.** Develop and test with a throwaway wallet
> and tiny amounts only. Never test with a seed phrase that holds real
> savings, and never paste a real seed phrase anywhere.

## Making a change: fork → branch → pull request

```bash
# Start from the latest main
git checkout main
git pull upstream main

# One branch per change, named after what it does
git checkout -b fix/receive-qr-size
# ... make your change, add/extend tests ...
npm test && npm run build

git add <files you changed>
git commit -m "Fix receive QR size on small screens"
git push origin fix/receive-qr-size
```

Then open a pull request from your fork to `0xkhokon/os-non-custodial-wallet:main`
on GitHub and fill in the PR template:

1. **What changed** and **why** (link the issue, e.g. `Fixes #12`).
2. **Security / privacy impact** — complete the checklist honestly.
3. **Verification** — tests/build you ran, screenshots for UI changes
   (desktop *and* mobile width), throwaway wallet only.

Branch naming is a suggestion, not a gate: `fix/…`, `feat/…`, `docs/…`,
`i18n/…`, `test/…`, `chore/…`.

### Keeping your fork up to date

```bash
git fetch upstream
git checkout main
git merge upstream/main
git push origin main
```

## Review and merging

**Anyone may propose; nobody merges alone.** `main` is branch-protected:
no direct pushes, merging requires a pull request with approving review
(Code Owners review for security-critical paths) and green CI + CodeQL,
with no bypass for admins or the owner. Dependabot and CodeQL run
automatically; secret scanning with push protection blocks committed
secrets. Full model and maintainer checklist:
[docs/REPOSITORY-SECURITY.md](docs/REPOSITORY-SECURITY.md).

- Review is public. Anyone may review a PR; maintainers merge when CI is
  green and the change fits the ground rules above.
- **Sign your commits** (required once branch protection enforces it).
  SSH signing reuses your GitHub SSH key:

  ```bash
  git config --global gpg.format ssh
  git config --global user.signingkey ~/.ssh/id_ed25519.pub
  git config --global commit.gpgsign true
  ```

  Add the same public key on GitHub as a *signing* key
  (Settings → SSH and GPG keys). GPG signing works too. Details:
  [docs/REPOSITORY-SECURITY.md](docs/REPOSITORY-SECURITY.md#5-signed-commits-guidance-for-contributors).
- Security-sensitive changes (vault, derivation, signing, send flow) may
  need extra review or an audit before merge — that is about protecting
  users' funds, not about gatekeeping contributors.
- If a PR goes stale, maintainers may ask for a rebase; if you cannot
  continue, say so on the PR and someone else can pick it up. Abandoned
  work is still a contribution.
- Forking is always allowed under MIT. If a change is not merged here, you
  may still ship it in your own fork — that is the point of open source.

## Code guidelines

- Keep dependencies minimal and pinned; justify any new dependency in the PR
  (supply-chain risk is a real risk for a wallet).
- Add/extend tests for derivation, vault, address, or signing changes.
- Keep the UI understandable for non-technical users; plain language wins.
  The design is minimal and editorial — no gradients, glassmorphism, or
  decorative clutter; desktop and mobile layouts are both first-class.
- Match the existing style: vanilla JS modules in `src/`, no framework,
  small focused functions, comments that explain *why*.
- Do not commit `dist/`, `release/`, `node_modules/`, keys, `.env` files,
  or generated platform artefacts (see `.gitignore`).

## Labels

Issues and PRs use these labels so newcomers can find work:

| Label | Meaning |
| --- | --- |
| `good first issue` | Small, well-scoped, good for a first contribution |
| `help wanted` | Maintainers would especially welcome outside help |
| `bug` | Something does not work |
| `enhancement` | New feature or improvement |
| `documentation` | Docs, guides, README |
| `translation` | Interface language work in `src/i18n.js` |
| `security` | Security hardening or review (vulnerabilities: private first) |
| `design` | UI/UX and visual design |
| `platforms` | Extension / desktop / Android / iOS builds |
| `question` | Needs discussion or clarification |
| `dependencies` | Dependency updates (usually from Dependabot) |

Maintainers: label definitions (name, colour, description) and one-time
setup commands live in [.github/labels.yml](.github/labels.yml). New
contributors cannot apply labels themselves — comment on an issue if you
think it should carry `good first issue` or `help wanted`.

## Reporting bugs / security issues

- Bugs: open an issue with steps to reproduce (throwaway wallet only;
  this wallet is mainnet only, so never experiment with real funds).
- Security vulnerabilities: report privately first — see SECURITY.md. Do not
  disclose publicly until maintainers have had a chance to fix.

## Governance

See [GOVERNANCE.md](GOVERNANCE.md). In short: open proposals/PRs, no special
founder control, and forking is always allowed under MIT. Regular
contributors can become maintainers through sustained, trusted work — see
the governance doc.

## Translations

Interface strings live in `src/i18n.js`. English is the default and
Bengali is complete; other languages cover the core interface with
English fallback for long paragraphs. To improve or add a language, fill
in keys in `src/i18n.js` — the test suite checks core-key coverage and
that Bengali stays complete. Seed phrases always remain English BIP39.

## Code of conduct

Be kind and constructive — see [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
