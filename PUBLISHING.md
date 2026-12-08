# Publishing to GitHub — step by step

Everything is prepared locally. Publishing needs Khokon's GitHub account;
no repo has been created and nothing has been pushed yet.

Replace `<github-username>` with the real GitHub username (or organisation
name) in every command below.

## 1. Create the repository on GitHub

1. Sign in to GitHub and create a new **public** repository named:
   `os-non-custodial-wallet`
2. Description suggestion:
   `Open Source Non-custodial Wallet — multichain (EVM, Bitcoin, Solana), non-custodial, privacy address rotation. Your keys, your coins.`
3. Do **not** initialise it with a README/license/.gitignore — this local
   repo already has them, and an empty repo makes the first push clean.

## 2. Push this local repo

```bash
cd ~/workspace/os-non-custodial-wallet
git remote add origin https://github.com/<github-username>/os-non-custodial-wallet.git
git branch -M main
git push -u origin main
```

(If GitHub asks for authentication, use a personal access token or SSH key —
never share your GitHub password with anyone, including in chat.)

## 3. After the first push

- Confirm the README renders, CI runs green (Actions tab: `npm ci`,
  `npm test`, `npm run build`), and the MIT license is detected.
- Fill in the placeholder links/badges in README.md with the real repo URL.
- Add repository topics, e.g. `wallet`, `non-custodial`, `bitcoin`,
  `ethereum`, `solana`, `open-source`, `self-custody`.
- Optional hosting of a reference copy: enable **GitHub Pages** (Settings →
  Pages) from a build of `dist/`, or host `dist/` anywhere / pin it to IPFS.
  Remind users that self-hosting a verified build is safest
  (DECENTRALIZATION.md) — a hosted copy must never be the only option.
- Optional but recommended: protect `main` (require PR + passing CI),
  enable Dependabot alerts, and enable private vulnerability reporting
  (Settings → Security) so SECURITY.md reports have a private channel.

## 4. Donations / foundation (only after multisig setup)

Do not publish donation addresses until the treasury exists:

1. Choose 5 independent signers; create the multisig (recommended 3-of-5,
   e.g. a Safe for EVM, equivalent multisig for Bitcoin/Solana).
2. Test with a tiny amount first; verify every signer can sign.
3. Replace the `PLACEHOLDER` addresses in FOUNDATION.md and DONATIONS.md
   and fill in `FOUNDATION_ADDRESSES` in `src/foundation.js` (this ungates
   the wallet's voluntary-donate action; the wallet charges no fee)
   with the real multisig addresses, signer identities/keys, and explorer
   links; uncomment/fill `.github/FUNDING.yml` if using GitHub Sponsors or
   a custom link.
4. Announce the addresses only through the official repo. Warn about fake
   addresses.
5. Sort out legal registration/tax status with proper advice before calling
   it a registered foundation/charity (FOUNDATION.md currently says
   "proposed — not yet legally registered", which is the honest status).

## 5. First release (optional)

```bash
npm ci && npm test && npm run build
cd dist && sha256sum * > ../SHA256SUMS.txt && cd ..
git tag -a v0.1.0 -m "OS Non-custodial Wallet v0.1.0 (unaudited, testnet-first)"
git push origin v0.1.0
```

Attach the build + `SHA256SUMS.txt` to a GitHub Release so users can verify
what they run.
