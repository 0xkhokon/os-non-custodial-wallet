// OS Non-custodial Wallet — Electron desktop shell (Windows/macOS/Linux).
// The wallet itself is the same bundled web app in dist/; this process only
// opens a hardened window. No Node access for the renderer, ever.
// Served over a custom app:// protocol (not file://) because ES modules
// are CORS-blocked on file:// and localStorage needs a stable origin.
const { app, BrowserWindow, shell, protocol, net } = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const DIST = path.join(__dirname, "..", "dist");
protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

function createWindow() {
  const win = new BrowserWindow({
    width: 480, height: 820, minWidth: 380, minHeight: 600,
    title: "OS Non-custodial Wallet",
    icon: path.join(__dirname, "..", "public", "icons", "icon-512.png"),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });
  // External links (explorers) open in the system browser, never in-app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (!url.startsWith("app://")) { e.preventDefault(); shell.openExternal(url); }
  });
  // Leaving the app locks the wallet: reload to the password screen when
  // the window is minimized (renderer also auto-locks on visibility).
  win.on("minimize", () => win.webContents.reload());
  win.loadURL("app://wallet/index.html");
  return win;
}

app.whenReady().then(() => {
  protocol.handle("app", (request) => {
    const url = new URL(request.url);
    const rel = decodeURIComponent(url.pathname).replace(/^\/+/, "") || "index.html";
    const file = path.normalize(path.join(DIST, rel));
    if (!file.startsWith(DIST + path.sep) && file !== DIST)
      return new Response("Forbidden", { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
