# PC software (Electron)

Windows / macOS / Linux desktop app wrapping the same wallet in `dist/`.
Electron was chosen because it builds and packages on this Linux VM today;
a Tauri port (smaller binaries) is possible later — it needs the Rust
toolchain, which is not installed here.

```bash
npm install
npm run build          # build the wallet web app into dist/
npm run desktop        # run the desktop app locally
npm run dist:desktop   # package installers for the current OS (electron-builder)
```
CI (`.github/workflows/platforms.yml`) packages Windows (NSIS), macOS (DMG)
and Linux (AppImage) on their native runners.

Security: sandboxed renderer, context isolation, no Node integration,
external links open in the system browser, minimizing reloads to the
password screen (auto-lock). Release builds should be code-signed
(Windows Authenticode / Apple notarization — paid developer accounts,
Khokon's/foundation's to create); unsigned builds will show OS warnings.
The encrypted vault lives in the app's local storage, same as web.
