# Security Policy

## Status

OS Non-custodial Wallet is **unaudited** software. It is testnet-first by
design: every chain defaults to a testnet, and mainnet use shows a real-funds
warning. Do not store large amounts of funds in this wallet until it has had
an independent security audit.

## Auto-lock

There is no manual "Lock wallet" or "Remove wallet from this device"
button. The wallet locks automatically whenever you leave it: closing or
reloading the page, navigating away, or backgrounding the tab/app
(`visibilitychange` hidden / `pagehide`) clears the decrypted seed and any
pending send from memory, and returning always requires the password.
The encrypted vault remains in browser storage — auto-lock does not delete
it. To remove a wallet from a device entirely, clear this site's browser
storage; restoring afterwards requires the seed phrase.

## Your responsibilities

- Write your seed phrase on paper and store it offline. Never share it, never
  type it into a website someone sent you, and never store it in photos,
  chats, or cloud notes.
- Use a strong, unique wallet password. The encrypted vault is only as strong
  as that password if someone copies it from your browser storage.
- Run your own copy of the code (clone, review, build) instead of trusting a
  hosted copy, and keep your device and browser free of malware.

## Reporting a vulnerability

Please report security issues privately to the project maintainer (Khokon)
before disclosing them publicly, with steps to reproduce. Do not include a
real seed phrase, private key, or password in a report — use a throwaway test
wallet.

## Supported versions

Only the latest release on the main branch is supported.
