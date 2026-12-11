## What changed

<!-- One or two sentences. Link the issue: Fixes #123 -->

## Why

## How to verify

<!-- Commands run, screens checked (desktop + mobile), throwaway wallet only -->

## Security / privacy check

- [ ] Keys/seed never leave the device; no custody added
- [ ] No admin/owner control, remote config, kill switch, or hidden fees
- [ ] No analytics/telemetry/tracking or user accounts
- [ ] Mainnet-only networks and real-funds warnings intact
- [ ] No real seed phrase / private key / password / secret anywhere in this PR
- [ ] New dependency? If yes, it is pinned and justified above
      (supply-chain risk is a real risk for a wallet)

## Verification

- [ ] `npm test` passes
- [ ] `npm run build` passes
- [ ] Tests added/extended for behaviour changes (or N/A, explained above)
- [ ] UI change? Screenshots attached for desktop and mobile widths
- [ ] Docs updated if behaviour, setup, or settings changed

<!--
Anyone may propose updates; merging requires review + green CI
(branch protection on main — no direct pushes). Security-sensitive
changes (vault, derivation, signing, send flow) get extra review.
Thank you for contributing!
-->
