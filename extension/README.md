# Browser extension (Manifest V3)

Chrome / Edge / Brave / Opera, and Firefox (MV3, 115+).

## Build & load unpacked (test today)
```bash
npm install
npm run build:extension
```
- **Chrome/Edge/Brave:** open `chrome://extensions`, enable *Developer mode*,
  *Load unpacked*, select this `extension/` folder.
- **Firefox:** open `about:debugging#/runtime/this-firefox`, *Load Temporary
  Add-on*, select `extension/manifest.json`. (Permanent install needs signing
  via addons.mozilla.org.)

## Security / permissions
- All code is bundled locally — no remote code, strict CSP in `manifest.json`.
- Permissions: `storage` only. Host permissions are limited to the exact
  public RPC/API domains the wallet queries (PublicNode EVM RPCs,
  blockstream.info, Solana RPCs) — no `<all_urls>`, no tabs/history/cookies.
- No content scripts: the extension cannot read or modify web pages, and
  websites cannot talk to it (no dApp provider injection in v0.1).
- Same wallet core as web: 24-word seed, encrypted vault in extension
  local storage, auto-lock when the popup closes, zero fee.

## Publishing later (Khokon's accounts)
- Chrome Web Store: one-time US$5 developer account; upload a zip of this
  folder (`os-non-custodial-wallet-extension.zip`), privacy policy URL and
  permission justifications required.
- Firefox AMO: free developer account; submit the same zip for signing.
- Edge Add-ons: free; same package.
