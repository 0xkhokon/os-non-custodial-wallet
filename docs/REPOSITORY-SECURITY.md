# Repository security — open to everyone, mergeable by no one alone

**Anyone can propose an update. Nobody — including the owner — should be
able to merge code into `main` without review, and no hacker should be
able to sneak code in.**

This document is the checklist a maintainer follows to lock the GitHub
repository down while keeping contributions open. Items marked
**(in repo)** already exist as files; items marked **(GitHub settings)**
must be switched on once in the repository settings — they cannot be
set from code alone.

## The model

| Action | Who |
| --- | --- |
| Fork, branch, commit in a fork | Anyone, no permission needed |
| Open an issue / feature proposal | Anyone |
| Open a pull request to `main` | Anyone |
| Review a pull request | Anyone (public review) |
| Merge to `main` | Maintainers only, **after** required review + green CI |
| Push directly to `main` | **Nobody** (branch protection) |
| Change repo settings / workflows | Repo admins only, with 2FA |

## 1. Branch protection on `main` (GitHub settings)

Settings → Branches → Add branch protection rule (or Rulesets) for `main`:

- [ ] **Require a pull request before merging**
  - [ ] Require approvals: **1** minimum (2 for security-critical paths
        once there are enough maintainers)
  - [ ] Dismiss stale approvals when new commits are pushed
  - [ ] Require review from Code Owners (see `.github/CODEOWNERS`) **(in repo)**
  - [ ] Require approval of the most recent reviewable push
- [ ] **Require status checks to pass before merging**
  - [ ] `CI / test-and-build`
  - [ ] `CodeQL / Analyze (javascript-typescript)`
  - [ ] Require branches to be up to date before merging
- [ ] **Require conversation resolution before merging**
- [ ] **Require signed commits** (see §5)
- [ ] **Require linear history** (optional, keeps history auditable)
- [ ] **Do not allow bypassing the above settings** — applies to admins
      and the owner too. This is the point: no single account, even a
      compromised owner account, can merge alone.
- [ ] Block force pushes and branch deletion on `main`

Until a second maintainer exists, "1 approval" means the owner reviews
outside PRs and outside reviewers review the owner's PRs — the owner
still opens PRs for their own changes instead of pushing to `main`.

## 2. Secret scanning (GitHub settings)

Settings → Code security and analysis:

- [ ] **Secret scanning: on** — GitHub alerts if a known secret format
      is committed.
- [ ] **Push protection: on** — blocks pushes that contain detected
      secrets *before* they land. This is the important one.
- [ ] **Dependabot alerts: on** and **Dependabot security updates: on**
      (update PRs are configured in `.github/dependabot.yml` **(in repo)**).
- [ ] **Code scanning (CodeQL):** workflow in
      `.github/workflows/codeql.yml` **(in repo)**; confirm results show
      under Security → Code scanning.

Repo-side hygiene that backs this up **(in repo)**: `.gitignore` excludes
`.env*`, keystores, signing keys and build artefacts; the PR template
requires a "no secret anywhere in this PR" attestation; CONTRIBUTING.md
forbids real seed phrases/keys in issues, PRs, tests and commits.

**If a secret is ever committed:** treat it as compromised forever.
Rotate/revoke it first, then remove it from history — deleting the file
in a later commit is not enough, because forks and clones keep copies.
A leaked seed phrase means those funds must move to a new wallet
immediately; there is no other fix.

## 3. Dependency and supply-chain safety

- Dependencies are pinned and installed with `npm ci` from the lockfile.
- Dependabot opens weekly update PRs **(in repo)** — review them like
  any PR, never auto-merge. Read changelogs for crypto libraries
  (`ethers`, `@scure/*`, `@solana/web3.js`, Capacitor, Electron).
- New dependencies need justification in the PR (see CONTRIBUTING.md).
- Workflows run with least-privilege `permissions: contents: read`
  **(in repo)**; the CodeQL job adds only `security-events: write`.
- Future hardening: pin GitHub Actions to full commit SHAs instead of
  version tags, and publish release checksums/signatures so users can
  verify downloads.

## 4. Account security for maintainers (GitHub settings)

A compromised maintainer account is the most realistic "hack this repo"
path, so:

- [ ] **Two-factor authentication (2FA) required** for everyone with
      write access (Settings → ... → require 2FA for the account; use
      an authenticator app or security key, not SMS).
- [ ] No personal access tokens with broad scopes lying around; prefer
      fine-grained tokens, short expiry, repo-scoped.
- [ ] Review Settings → Collaborators regularly; remove stale access.
- [ ] Enable **private vulnerability reporting** (Settings → Code
      security) so researchers can report via Security → Advisories
      instead of public issues (linked from the issue template chooser).

## 5. Signed commits (guidance for contributors)

Signed commits prove a commit really came from the claimed author.
Maintainers should sign; contributors are encouraged to. Once branch
protection requires signed commits, unsigned PR commits cannot merge
until re-signed.

SSH signing (simplest, reuses your GitHub SSH key):

```bash
git config --global gpg.format ssh
git config --global user.signingkey ~/.ssh/id_ed25519.pub
git config --global commit.gpgsign true
git config --global tag.gpgsign true
```

Then add the same public key on GitHub as a **signing key**
(Settings → SSH and GPG keys → New SSH key → key type: Signing Key).
Verify with `git log --show-signature -1`; GitHub shows a "Verified"
badge on signed commits.

GPG signing also works (`gpg.format openpgp`); the requirement is a
verified signature, not a specific tool.

## 6. What this does and does not guarantee

- It makes **sneaking code into `main`** require defeating review, CI,
  CodeQL, secret scanning, *and* a maintainer's 2FA — several
  independent layers, which is the same defence-in-depth idea as the
  wallet itself (see [SECURITY.md](../SECURITY.md)).
- It does **not** make the wallet audited or unhackable, and it does not
  stop a user from running a malicious fork. Users should verify they
  are on the real repository, review code, and build their own copy
  for real funds.
- Forking stays free under MIT. Openness and merge-safety are not in
  conflict: **propose freely, merge carefully.**
