import { Buffer } from "buffer";
globalThis.Buffer = globalThis.Buffer ?? Buffer;
import QRCode from "qrcode";
import { ethers } from "ethers";
import "./style.css";
import {
  encryptVault, decryptVault, saveVault, loadVault, hasVault,
} from "./vault.js";
import {
  NETWORKS, createMnemonic, isValidMnemonic, walletFromMnemonic,
  getBalance, prepareSend, sendPrepared,
} from "./wallet.js";
import {
  BTC_NETWORKS, btcAccountFromMnemonic, btcScanBalances, prepareBtcSend, broadcastBtc,
  SOL_NETWORKS, solKeypairFromMnemonic, solBalance, prepareSolSend, sendSol,
} from "./chains.js";
import {
  loadRotation, saveRotation, currentIndex, openReceiveIndex, shownIndices, scanIndices, GAP_LIMIT,
} from "./rotation.js";
import { donationAddressFor } from "./foundation.js";
import {
  tokensForNetwork, saveCustomToken, erc20Balance, fetchErc20Metadata,
  prepareErc20Send, sendPreparedErc20, splBalance, fetchSplMetadata,
  prepareSplSend, sendPreparedSpl, formatTokenAmount,
} from "./tokens.js";
import { installAutoLock } from "./autolock.js";
import { loadAvatar, saveAvatar, removeAvatar, avatarDataUrlFromFile } from "./avatar.js";
import {
  AGENT_COINS, loadAgentSettings, saveAgentSettings, fetchPrices, analyze,
  loadPaper, savePaper, applyPaperTrade,
} from "./agent.js";
import { LANGUAGES, t, loadLanguage, saveLanguage, isRtlLanguage } from "./i18n.js";

const app = document.getElementById("app");

// In-memory only. Cleared by auto-lock whenever the user leaves the
// wallet (page close/reload, navigation away, tab/app backgrounded).
// Never persisted in plain text. There is no manual lock/remove button.
let mnemonic = null;
let rotation = loadRotation();
let tab = "evm";
let evmNetwork = NETWORKS[0];       // Ethereum mainnet by default
let btcNetwork = BTC_NETWORKS[0];   // Bitcoin mainnet (only network)
let solNetwork = SOL_NETWORKS[0];   // Solana mainnet (only network)
let sendFromIndex = { evm: 0, sol: 0 };
let pendingSend = null;
let view = "receive"; // "home" | "receive" | "send" | "agent" | "addresses" | "foundation" | "detail" | "settings"
let agentSettings = loadAgentSettings();
let agentProposals = [];
let agentPaper = loadPaper();
let settingsSeedShown = false;
let hideBalance = false; // seed backup visible only after password re-entry
const WALLET_VERSION = "0.1.0";
let selectedToken = null; // null = native coin; otherwise a token registry entry
let avatarData = loadAvatar(); // user profile photo data URL, or null = logo
let lang = loadLanguage();
const tr = (key, vars) => t(lang, key, vars);
function applyLanguage() {
  document.documentElement.lang = lang;
  document.documentElement.dir = isRtlLanguage(lang) ? "rtl" : "ltr";
}
applyLanguage();
function currentChainKey() {
  return tab === "btc" ? btcNetwork.id : tab;
}
// Exactly one fresh address per Receive open. Called only from explicit
// Receive-open actions (unlock landing, Receive tab click, chain switch
// back to Receive, BTC network switch in Receive) — never from re-renders.
function openReceive() {
  const idx = openReceiveIndex(rotation, currentChainKey());
  saveRotation(rotation);
  return idx;
}
function enterWallet() {
  view = "home";
  openReceive();
  renderDashboard();
}

// Auto-lock: leaving the wallet (closing/reloading the page, navigating
// away, backgrounding the tab/app) clears the decrypted seed and any
// pending send from memory and returns to the password screen. The
// encrypted vault stays in browser storage. The epoch guards async
// unlock/save/send completions that finish after a lock: they must not
// resurrect an unlocked wallet in the background.
let lockEpoch = 0;
function lockWallet() {
  lockEpoch += 1;
  mnemonic = null;
  pendingSend = null;
  agentProposals = [];
  settingsSeedShown = false;
  view = "receive";
  rerender = () => renderWelcome();
  renderWelcome();
}
installAutoLock({ onLock: lockWallet });

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => (
  { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
));

const LOGO_SVG = `<svg viewBox="0 0 512 512" aria-hidden="true"><rect width="512" height="512" rx="112" fill="#002d2a"/><path d="M316.1 425.8C308.3 423.3 302.4 416 300.8 406.7C299.7 400.9 299.9 391.1 301.1 382.9C302.7 371.5 304.2 367.6 310.9 357.3C322.9 338.9 330.5 322.1 333.1 308.4C334.5 301 333.6 294.4 330 286.5C323.4 271.9 314.4 255.9 310.6 252C304.8 246 298.2 244.7 282.4 246.5C278.7 246.9 269.6 248 262.2 248.8C249.3 250.3 248.6 250.4 247.3 251.6C244.7 254.3 246.3 260.8 250.9 265.9C257 272.8 268.1 276.5 282.7 276.5C287.4 276.5 287.8 276.4 291 274.7C294.7 272.7 296.5 272.5 297.5 273.7C298.7 275.1 297.6 276.9 294.6 278.6C291.4 280.4 291.3 280.8 292.9 285.8C294.2 290 296.3 293.6 299.5 297.1C302.1 299.9 302.6 301.3 301.5 302.5C299.8 304.1 296.3 302 293.1 297.5C292.3 296.3 291.4 295.4 291 295.4C290.7 295.4 289.1 296.1 287.7 297C268.6 308.2 257.6 326.4 256.7 347.9C256.5 351.6 256.1 354.8 255.9 355.2C255.1 356.2 253.1 355.9 252.2 354.7C250.5 352.2 251.8 339 254.8 329.7C259.6 314.3 270.9 300.6 285.1 292.8C287.1 291.6 288.8 290.4 288.8 290C288.8 289.6 288.3 287.5 287.7 285.5L286.5 281.7L281.1 281.5C278.1 281.4 275.5 281.4 275.2 281.5C274.9 281.6 274.3 282.5 273.8 283.7C270.7 290.3 261 295.1 253.7 293.4C252.2 293.1 249.6 292.1 247.9 291.3C246.3 290.5 245 289.8 244.9 289.8C244.9 289.8 244.2 290.8 243.5 292C241.7 295.2 237.5 298.8 234.1 300.1C229.9 301.8 224 301.7 220.2 300.1L217.5 298.8L216.5 300.1C212.4 305.4 208.8 307.3 203.1 307.6C195.3 308 192.1 306 187.7 297.8C184.9 292.7 180.2 281.2 177.9 274.1C177.1 271.5 176.2 269.5 176 269.7C175.2 270.1 175.9 295 176.9 302.8C178.7 317.5 181.9 330.7 186.6 342.1C190.6 351.8 193.7 357.4 201 367.6C204.7 373 208 379.9 209.4 385.2C210 387.4 210.7 392.2 211 396C211.5 401.7 211.5 403.4 210.8 408C209.4 416.8 206.7 421.1 201.1 423.9C198.3 425.3 197.5 425.5 193 425.5C183.7 425.5 173.7 422.7 165.1 417.9C143.4 405.7 123.4 388 108.3 367.6C88.9 341.5 77.9 314 73.2 280.1C71.5 268.1 71.5 248.4 73.2 236.1C77.9 201 90.7 171 112.4 143.9C139.8 109.9 178.4 86.5 220.9 78.1C242.4 73.9 266.2 73.7 288.5 77.6C333.6 85.4 376.3 111.8 404 148.7C426.8 179.3 438.9 213.3 440.6 251.9C441.5 273.5 437.2 300 429.3 321.2C416.1 356.8 393.9 385.6 362.4 408.2C352.1 415.6 335.8 424.1 329 425.7C325.2 426.7 318.9 426.7 316.1 425.8ZM330.6 420.1C341.6 416.4 358.6 405.9 372.2 394.6C382.8 385.8 396.2 370.9 404.5 358.9C415.6 342.6 424.9 322.1 430.1 302.5C437.5 274.1 437.5 242.1 430.3 214.5C420.7 178.5 401.3 147.1 373.8 123.4C333.2 88.6 280.8 73.4 228.9 81.6C197.2 86.6 169.1 99.2 143.4 119.8C135.6 126.1 124.3 137.2 118.6 144C93.6 174.4 79.6 209.6 77.2 247.6C74.7 288.1 87.2 330.5 111.1 362.8C124.7 381.2 138.9 394.8 157.7 407.4C171.6 416.7 183 420.8 194.1 420.3C197.6 420.1 198.3 419.9 200 418.5C203.6 415.6 204.8 413.2 205.9 406.3C206.5 402.4 205.8 393.5 204.5 387.3C203.3 382.2 199.4 374.4 194.6 367.6C182 350 174.6 328.6 171.4 301.3C170.6 293.6 170.5 266.4 171.4 260.1C172.9 249.1 175.6 242.4 179.6 239.2C183.9 235.8 190.6 233.8 196.1 234.1L198.9 234.2L199.5 231.1C201.3 222.4 207.9 216.3 216.7 215C220 214.6 225.6 215.1 227.4 216.1C228.9 216.9 229.3 216.7 229.8 214.8C231.2 209.9 235.1 205.7 240.6 203.1C243.8 201.6 244.3 201.5 249.9 201.5C255.3 201.5 256 201.6 258.9 202.9C260.7 203.7 262.5 204.8 263 205.4C265.3 207.9 265.2 208.4 265.2 170.9C265.2 133.2 265.3 132.4 267.8 125.8C269.2 121.9 273.1 117.7 276.6 116.2C284.5 112.8 293.8 117 296.6 125.4C297.5 128.3 298.3 132 299 137.7C299.9 144.9 302 169.6 302.6 179.5C303.9 202.6 304.7 217.8 305.2 228.9C305.5 235.5 305.8 241.3 306 241.8C306.1 242.2 307.3 243.2 308.6 244C313.5 246.9 317.1 251.4 323.7 262.9C327.3 269.1 335.1 285.4 336.7 290C338.1 293.9 338.2 294.7 338.2 302.1C338.2 308.9 338 310.6 337 314.1C332.6 329.4 327.4 340.5 316.5 357.8C309.4 369.3 308.6 371 306.9 378.2C305.8 382.7 305.5 385.5 305.3 393.3C305 403.2 305.3 405.6 307.2 410.7C309 415.6 314 420.2 318.6 421.4C321.2 422.1 326.6 421.5 330.6 420.1ZM207.8 301.3C209.5 300.5 211.7 298.2 212.6 296.3C213.3 295 213.2 294.4 211.2 288.1C206.6 274 203.4 262.1 201 249.9C200.2 246.1 199.4 242.1 199.2 241.2L198.9 239.4L195.6 239.2C188.8 238.9 182 242.4 179.6 247.6C178.4 250.3 178.4 256.1 179.7 261.1C183.9 277.9 193.1 299.7 196.7 301.6C199.5 303.1 204.7 303 207.8 301.3ZM231.5 295.7C234.4 294.7 237.8 291.8 239.1 289.3C240.8 285.9 240.9 284.2 239.2 280C235.8 271.2 233.5 262.2 230.9 246.8C230.4 244.1 229.3 233.7 228.6 225.9C228.4 223.9 228 222 227.6 221.7C226.3 220.6 220.6 219.6 217.9 219.9C210.1 220.9 205.1 226.2 204.4 234C203.8 241.4 207.8 259.9 215.1 283.4C217.4 290.8 217.8 291.8 219.6 293.4C222.9 296.4 227.1 297.2 231.5 295.7ZM262.9 287.4C265.3 286.2 269.5 281.9 269.2 281C269.1 280.7 267.2 280 264.9 279.5C258.3 277.9 252.9 275 248.3 270.4C244 266.1 242 262.5 241 257.5C240.4 253.9 241 251.3 243 248.8C245.2 246.2 247 245.7 257.2 244.4C262.5 243.8 266.9 243.2 267.1 243C267.4 242.7 266.5 233.1 265.4 224.6C264.1 214.1 262.2 210.4 256.8 207.6C251.2 204.8 243.6 205.9 238.5 210.4C234.1 214.2 233.1 218.7 234 229.4C235.4 246.9 239.1 264.8 243.8 277.4C246.1 283.6 247.7 285.6 251.6 287.6C253.8 288.6 254.8 288.8 257.5 288.6C259.5 288.5 261.7 288 262.9 287.4ZM281.9 241.6C283.8 241.3 288.9 241 293.1 240.9L300.8 240.7L300.7 237.2C300.6 235.3 300.3 229.5 300 224.3C299.7 219 299 205.9 298.5 195.1C296.9 164.7 294.8 140.2 293.1 131.8C292.1 127.3 290.2 123.2 288.3 121.9C282.9 118.1 276.2 120.2 272.9 126.7C269.8 132.9 269.8 132.9 269.9 180.1C270.1 221.3 270.1 223.3 271.3 232.2C271.9 237.3 272.5 241.7 272.7 242.1C272.9 242.8 274.5 242.7 281.9 241.6Z" fill="#e6c584" fill-rule="evenodd"/></svg>`;
// User's own profile photo when set, otherwise the wallet logo.
// Clicking it still opens Settings (data-logo-settings on the button).
function avatarHtml() {
  return avatarData
    ? `<img class="avatar-img" src="${avatarData}" alt="" />`
    : LOGO_SVG;
}
const CHAIN_MARK = {
  evm: `<svg class="chainmark" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 L19 12 L12 16 L5 12 Z" fill="currentColor" opacity=".85"/><path d="M12 18 L19 13.5 L12 22 L5 13.5 Z" fill="currentColor"/></svg>`,
  btc: `<svg class="chainmark" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#f7931a"/><text x="12" y="16.5" text-anchor="middle" font-size="13" font-weight="700" fill="#fff" font-family="system-ui,sans-serif">\u20bf</text></svg>`,
  sol: `<svg class="chainmark" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h13l-3 3.4H3Z" fill="#9945ff"/><path d="M3 10.3h13l-3 3.4H0Z" fill="#19b5a6" transform="translate(3 0)"/><path d="M6 15.6h13l-3 3.4H3Z" fill="#14f195"/></svg>`,
};
const ICON = {
  receive: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m6 10 6 6 6-6"/><path d="M4 21h16"/></svg>`,
  send: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3 10 14"/><path d="M21 3 14 21l-4-7-7-4Z"/></svg>`,
  home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 11 8-7 8 7"/><path d="M6 9.5V21h12V9.5"/></svg>`,
  list: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1" fill="currentColor" stroke="none"/><circle cx="3.5" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="3.5" cy="18" r="1" fill="currentColor" stroke="none"/></svg>`,
  shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6Z"/><path d="m9 12 2 2 4-4"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`,
  eye: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>`,
  trade: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 17 5-6 4 3 6-8"/><path d="M15 6h4v4"/></svg>`,
  robot: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="9" width="16" height="10" rx="3"/><path d="M12 9V5"/><circle cx="12" cy="4" r="1.4"/><circle cx="9" cy="14" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="14" r="1" fill="currentColor" stroke="none"/><path d="M9.5 17h5"/></svg>`,
  gear: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/></svg>`,
  chev: `<svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>`,
};
function header() {
  return `
  <div class="topbar">
    <div class="brand">
      <button type="button" class="mark logo-btn" data-logo-settings aria-label="${esc(tr("openSettings"))}" title="${esc(tr("settings"))}">${LOGO_SVG}</button>
      <div>
        <h1>Open Source Non-custodial Wallet</h1>
        <p><span class="short">OS Non-custodial Wallet</span> · ${esc(tr("tagline"))}</p>
      </div>
    </div>
    <div class="langrow">
      <label for="lang">${esc(tr("language"))}</label>
      <select id="lang">
        ${LANGUAGES.map((l) => `<option value="${l.code}" ${l.code === lang ? "selected" : ""}>${esc(l.name)}</option>`).join("")}
      </select>
    </div>
  </div>`;
}
// Re-render hook: each screen registers how to redraw itself in a new
// language without side effects (in particular, no fresh receive address).
let rerender = () => renderWelcome();
function wireLanguage(backFn = null) {
  for (const id of ["lang", "settings-lang"]) {
    const sel = document.getElementById(id);
    if (sel) sel.onchange = (e) => {
      lang = saveLanguage(e.target.value);
      applyLanguage();
      settingsSeedShown = false;
      rerender();
    };
  }
  // Clicking the logo anywhere (header, sidebar, welcome hero, account
  // avatar) opens Settings. On locked screens a limited settings page
  // is shown (no seed/password actions until unlock); a backFn keeps
  // e.g. a pending send confirmation intact.
  document.querySelectorAll("[data-logo-settings]").forEach((b) => {
    b.onclick = () => openSettings(backFn);
  });
}
function openSettings(backFn = null) {
  settingsSeedShown = false;
  if (mnemonic && !backFn) {
    view = "settings";
    sheetOpen = false;
    renderDashboard();
    window.scrollTo({ top: 0, behavior: "smooth" });
  } else {
    renderSettingsLocked(backFn || (() => renderWelcome()));
  }
}
function languageOptions() {
  return LANGUAGES.map((l) =>
    `<option value="${l.code}" ${l.code === lang ? "selected" : ""}>${esc(l.name)}</option>`).join("");
}
function settingsInfoSections(cfg) {
  const nets = cfg ? [
    ["EVM", evmNetwork], ["Bitcoin", btcNetwork], ["Solana", solNetwork],
  ] : [["EVM", NETWORKS[0]], ["Bitcoin", BTC_NETWORKS[0]], ["Solana", SOL_NETWORKS[0]]];
  return `
  <section class="settings-sec">
    <h3>${esc(tr("language"))}</h3>
    <select id="settings-lang" aria-label="${esc(tr("language"))}">${languageOptions()}</select>
  </section>
  <section class="settings-sec">
    <h3>${esc(tr("networksInfo"))}</h3>
    <p>${esc(tr("networksInfoBody"))}</p>
    ${nets.map(([name, n]) => `<div class="settings-row">
      <span class="s-t">${esc(name)}</span>
      <span class="settings-val">${esc(tr("currentNetwork"))}: ${esc(n.name)}
        <span class="badge old">Mainnet</span></span>
    </div>`).join("")}
  </section>
  <section class="settings-sec">
    <h3>${esc(tr("privacy"))}</h3>
    <p>${esc(tr("privacyNotes"))}</p>
  </section>
  <section class="settings-sec">
    <h3>${esc(tr("about"))}</h3>
    <div class="settings-row"><span class="s-t">OS Non-custodial Wallet</span>
      <span class="settings-val">${esc(tr("version"))} ${WALLET_VERSION}</span></div>
    <p>${esc(tr("aboutBody"))}</p>
    <p><a target="_blank" rel="noopener" href="https://github.com/0xkhokon/os-non-custodial-wallet">github.com/0xkhokon/os-non-custodial-wallet</a></p>
  </section>`;
}
function renderSettingsLocked(backFn, message = "", isError = false) {
  app.innerHTML = `${header()}
  <div class="card auth settings-card">
    <div class="settings-head">
      <button type="button" class="hero-logo logo-btn avatar-round" data-logo-settings aria-label="${esc(tr("settings"))}">${avatarHtml()}</button>
      <div><h2>${esc(tr("settings"))}</h2><p>${esc(tr("settingsSub"))}</p></div>
    </div>
    ${settingsInfoSections(null)}
    <section class="settings-sec">
      <h3>${esc(tr("security"))}</h3>
      <p>${esc(tr("autoLockExplain"))}</p>
      <p>${esc(tr("unlockForSecurity"))}</p>
    </section>
    <button class="ghost" id="settings-back">${esc(tr("back"))}</button>
    ${message ? `<div class="${isError ? "error" : "ok"}">${esc(message)}</div>` : ""}
  </div>
  <p class="footer">${esc(tr("footer"))}</p>`;
  rerender = () => renderSettingsLocked(backFn, message, isError);
  wireLanguage(backFn);
  document.getElementById("settings-back").onclick = () => backFn();
}

function errorBox(msg) {
  return msg ? `<div class="error">${esc(msg)}</div>` : "";
}

/* ---------------- Welcome / create / import / unlock ---------------- */

function renderWelcome(error = "") {
  const exists = hasVault();
  app.innerHTML = `${header()}
  <div class="card auth">
    <button type="button" class="hero-logo logo-btn" data-logo-settings aria-label="${esc(tr("openSettings"))}" title="${esc(tr("settings"))}">${LOGO_SVG}</button>
    <h2>${esc(exists ? tr("welcomeBack") : tr("welcomeTitle"))}</h2>
    <p>${esc(tr("welcomeBody"))}</p>
    <p>${esc(tr("privacyBody"))}</p>
    ${exists
      ? `<label for="pw">${esc(tr("password"))}</label>
         <input id="pw" type="password" autocomplete="current-password" placeholder="${esc(tr("passwordPlaceholder"))}" />
         <button class="primary" id="unlock">${esc(tr("unlock"))}</button>
         <p>${esc(tr("autoLock"))}</p>`
      : `<button class="primary" id="create">${esc(tr("create"))}</button>
         <button class="ghost" id="import">${esc(tr("import"))}</button>`}
    ${errorBox(error)}
  </div>
  <p class="footer">${esc(tr("footer"))}</p>`;

  rerender = () => renderWelcome(error);
  wireLanguage(() => renderWelcome(error));
  if (exists) {
    document.getElementById("unlock").onclick = async () => {
      const pw = document.getElementById("pw").value;
      const epoch = lockEpoch;
      try {
        const phrase = await decryptVault(loadVault(), pw);
        if (epoch !== lockEpoch) return; // auto-locked while unlocking
        mnemonic = phrase;
        enterWallet();
      } catch (e) {
        renderWelcome(e.message);
      }
    };
    document.getElementById("pw").addEventListener("keydown", (e) => {
      if (e.key === "Enter") document.getElementById("unlock").click();
    });
  } else {
    document.getElementById("create").onclick = () => renderCreate(createMnemonic());
    document.getElementById("import").onclick = () => renderImport();
  }
}

function passwordFields() {
  return `
    <label for="pw1">${esc(tr("setPassword"))}</label>
    <input id="pw1" type="password" autocomplete="new-password" />
    <label for="pw2">${esc(tr("repeatPassword"))}</label>
    <input id="pw2" type="password" autocomplete="new-password" />`;
}

async function saveWithPassword(phrase) {
  const pw1 = document.getElementById("pw1").value;
  const pw2 = document.getElementById("pw2").value;
  if (pw1.length < 8) throw new Error("Password must be at least 8 characters.");
  if (pw1 !== pw2) throw new Error("Passwords do not match.");
  const epoch = lockEpoch;
  const vault = await encryptVault(phrase, pw1);
  if (epoch !== lockEpoch) return; // auto-locked while saving
  saveVault(vault);
  mnemonic = phrase;
  enterWallet();
}

function renderCreate(phrase, error = "") {
  const words = phrase.split(" ");
  app.innerHTML = `${header()}
  <div class="card auth">
    <h2>${esc(tr("writeSeed"))}</h2>
    <p>${esc(tr("seedBody"))}</p>
    <div class="words">${words.map((w, i) => `<span><b>${i + 1}</b>${esc(w)}</span>`).join("")}</div>
    <label class="check"><input type="checkbox" id="written" />
      <span>${esc(tr("writtenCheck"))}</span></label>
    ${passwordFields()}
    <button class="primary" id="save" disabled>${esc(tr("saveWallet"))}</button>
    <button class="ghost" id="back">${esc(tr("back"))}</button>
    ${errorBox(error)}
  </div>`;
  rerender = () => renderCreate(phrase, error);
  wireLanguage(() => renderCreate(phrase, error));
  const save = document.getElementById("save");
  document.getElementById("written").onchange = (e) => { save.disabled = !e.target.checked; };
  save.onclick = async () => {
    try { await saveWithPassword(phrase); } catch (e) { renderCreate(phrase, e.message); }
  };
  document.getElementById("back").onclick = () => renderWelcome();
}

function renderImport(error = "") {
  app.innerHTML = `${header()}
  <div class="card auth">
    <h2>${esc(tr("importTitle"))}</h2>
    <p>${esc(tr("importBody"))}</p>
    <label for="phrase">${esc(tr("seedPhrase"))}</label>
    <textarea id="phrase" rows="3" autocomplete="off" spellcheck="false"
      placeholder="word1 word2 word3 ..."></textarea>
    ${passwordFields()}
    <button class="primary" id="save">${esc(tr("importSave"))}</button>
    <button class="ghost" id="back">${esc(tr("back"))}</button>
    ${errorBox(error)}
  </div>`;
  rerender = () => renderImport(error);
  wireLanguage(() => renderImport(error));
  document.getElementById("save").onclick = async () => {
    const phrase = document.getElementById("phrase").value.trim().toLowerCase().replace(/\s+/g, " ");
    if (!isValidMnemonic(phrase)) {
      renderImport("That seed phrase is not valid. Check every word and the word order.");
      return;
    }
    try { await saveWithPassword(phrase); } catch (e) { renderImport(e.message); }
  };
  document.getElementById("back").onclick = () => renderWelcome();
}

/* ---------------- Dashboard ---------------- */

function configFor(id) {
  if (id === "evm") {
    return {
      id, key: "evm", networks: NETWORKS, network: evmNetwork,
      setNetwork: (n) => { evmNetwork = n; },
      addressAt: (i) => walletFromMnemonic(mnemonic, i).address,
      pathAt: (i) => `m/44'/60'/0'/0/${i}`,
    };
  }
  if (id === "btc") {
    return {
      id, key: btcNetwork.id, networks: BTC_NETWORKS, network: btcNetwork,
      setNetwork: (n) => { btcNetwork = n; },
      addressAt: (i) => btcAccountFromMnemonic(mnemonic, btcNetwork, i).address,
      pathAt: (i) => `m/84'/${btcNetwork.coinType}'/0'/0/${i}`,
    };
  }
  return {
    id, key: "sol", networks: SOL_NETWORKS, network: solNetwork,
    setNetwork: (n) => { solNetwork = n; },
    addressAt: (i) => solKeypairFromMnemonic(mnemonic, i).publicKey.toBase58(),
    pathAt: (i) => `m/44'/501'/${i}'/0'`,
  };
}
function chainConfig() { return configFor(tab); }

async function balanceAtFor(id, cfg, index) {
  const address = cfg.addressAt(index);
  if (id === "evm") {
    const b = await getBalance(cfg.network, address);
    return { formatted: Number(b.formatted).toFixed(6), symbol: cfg.network.symbol };
  }
  if (id === "sol") {
    const b = await solBalance(cfg.network, address);
    return { formatted: b.formatted, symbol: "SOL" };
  }
  throw new Error("BTC balances are scanned separately.");
}
async function balanceAt(cfg, index) { return balanceAtFor(tab, cfg, index); }

/* Real per-chain totals for the holdings list. Cached per network so
   re-renders do not re-scan every chain; Refresh clears the cache.
   No prices are fetched, so amounts stay in coin units — never an
   invented fiat value. */
const assetTotals = new Map();
async function totalFor(id) {
  const cfg = configFor(id);
  const cacheKey = `${id}:${cfg.network.id}`;
  if (assetTotals.has(cacheKey)) return assetTotals.get(cacheKey);
  let result;
  if (id === "btc") {
    const accounts = scanIndices(rotation, cfg.key)
      .map((i) => btcAccountFromMnemonic(mnemonic, btcNetwork, i));
    const scan = await btcScanBalances(btcNetwork, accounts);
    result = { amount: scan.totalFormatted, symbol: btcNetwork.symbol };
  } else {
    const shown = shownIndices(rotation, cfg.key);
    const parts = await Promise.all(shown.map(async (i) => {
      try { return Number((await balanceAtFor(id, cfg, i)).formatted); }
      catch { return 0; }
    }));
    result = { amount: parts.reduce((a, b) => a + b, 0).toFixed(6), symbol: cfg.network.symbol };
  }
  assetTotals.set(cacheKey, result);
  return result;
}
function loadAssetTotals() {
  for (const id of ["evm", "btc", "sol"]) {
    totalFor(id).then(({ amount, symbol }) => {
      const el = document.getElementById(`asset-amt-${id}`);
      if (el) el.innerHTML = `${esc(amount)} <span class="a-sym">${esc(symbol)}</span>`;
    }).catch(() => {
      const el = document.getElementById(`asset-amt-${id}`);
      if (el) el.textContent = "—";
    });
  }
}
/* Huge balance with a muted decimal part, like a banking app —
   but the number itself is the real on-chain coin amount. */
function balanceHtml(amount, symbol) {
  if (hideBalance) return `<span class="dec">••••••</span>`;
  const [whole, frac] = String(amount).split(".");
  const grouped = Number(whole).toLocaleString("en-US");
  return `${esc(grouped)}${frac ? `<span class="dec">.${esc(frac)}</span>` : ""}<span class="sym">${esc(symbol)}</span>`;
}

function curSymbol(cfg) { return selectedToken ? selectedToken.symbol : cfg.network.symbol; }
async function tokenTotal(token, cfg) {
  const shown = shownIndices(rotation, cfg.key);
  let raw = 0n;
  for (const i of shown) {
    try {
      const b = tab === "sol"
        ? await splBalance(cfg.network, token, cfg.addressAt(i))
        : await erc20Balance(cfg.network, token, cfg.addressAt(i));
      raw += b.raw;
    } catch { /* one address failing must not hide the rest */ }
  }
  return { raw, formatted: formatTokenAmount(raw, token.decimals) };
}
const tokenTotals = new Map();
function loadTokenBalances(cfg) {
  if (tab === "btc") return;
  const tokens = tokensForNetwork(tab, cfg.network.id);
  tokens.forEach((token, idx) => {
    const key = `${cfg.network.id}:${token.address || token.mint}`;
    const apply = (formatted) => {
      const el = document.getElementById(`token-amt-${idx}`);
      if (el) el.innerHTML = `${esc(formatted)} <span class="a-sym">${esc(token.symbol)}</span>`;
    };
    if (tokenTotals.has(key)) { apply(tokenTotals.get(key)); return; }
    tokenTotal(token, cfg).then(({ formatted }) => {
      tokenTotals.set(key, formatted); apply(formatted);
    }).catch(() => {
      const el = document.getElementById(`token-amt-${idx}`);
      if (el) el.textContent = "—";
    });
  });
}
const TOKEN_COLORS = { USDT:"#26a17b", USDC:"#2775ca", "USDC.e":"#2775ca", DAI:"#f5ac37",
  BUSD:"#f0b90b", WETH:"#627eea", WBTC:"#f7931a", BTCB:"#f7931a", WBNB:"#f0b90b",
  LINK:"#2a5ada", UNI:"#ff007a", ARB:"#28a0f0", ETH:"#627eea" };
function tokenIcon(token) {
  const color = TOKEN_COLORS[token.symbol] || "#5f6a63";
  const label = token.stable ? "$" : token.symbol.slice(0, 2);
  return `<span class="coin token-coin" style="background:${color}">${esc(label)}</span>`;
}
const ASSETS = [
  { id: "btc", name: "Bitcoin" },
  { id: "evm", name: "Ethereum" },
  { id: "sol", name: "Solana" },
];
let sheetOpen = false;
let chartRange = "1M";
/* Deterministic illustrative line (NOT market data): the wallet has no
   price feed, and the caption under the chart says so plainly. */
function illustrativeChart(range) {
  const seeds = { "1D": 7, "1W": 13, "1M": 29, "1Y": 41, "Max": 53 };
  let x = seeds[range] || 29;
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    x = (x * 9301 + 49297) % 233280;
    const r = x / 233280;
    const y = 78 - i * 0.85 - Math.sin(i / 4.2) * 13 - r * 16;
    pts.push(`${(i * 10).toFixed(0)},${Math.max(8, Math.min(96, y)).toFixed(1)}`);
  }
  return `<svg class="chart" viewBox="0 0 400 104" preserveAspectRatio="none" aria-hidden="true">
    <polyline points="${pts.join(" ")}" fill="none" stroke="#4b5570" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>
  </svg>`;
}
function navItems() {
  // Bottom nav: Home / Send / AI Agent / Settings. (No Card option;
  // Receive stays on the home screen's black pill button.)
  return [
    ["home", tr("home"), ICON.home],
    ["send", tr("send"), ICON.trade],
    ["agent", tr("aiAgent"), ICON.robot],
    ["settings", tr("settings"), ICON.gear],
  ];
}
function sideNavItems() {
  return [
    ["home", tr("home"), ICON.home],
    ["receive", tr("receive"), ICON.receive],
    ["send", tr("send"), ICON.send],
    ["agent", tr("aiAgent"), ICON.robot],
    ["addresses", tr("addresses"), ICON.list],
    ["foundation", tr("foundation"), ICON.shield],
    ["settings", tr("settings"), ICON.gear],
  ];
}
function isNavActive(id) {
  if (id === "home") return view === "home" || view === "detail";
  return view === id;
}
function sparkline(seedText) {
  let x = 0;
  for (const c of seedText) x = (x * 31 + c.charCodeAt(0)) % 9973;
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    x = (x * 9301 + 49297) % 233280;
    pts.push(`${i * 5},${(8 + (x / 233280) * 14).toFixed(1)}`);
  }
  return `<svg class="spark" viewBox="0 0 60 30" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts.join(" ")}" fill="none" stroke="#8a918c" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
}
function stableTokens() {
  return tokensForNetwork("evm", evmNetwork.id).filter((t) => t.stable);
}
function loadStableBalances() {
  const cfg = configFor("evm");
  stableTokens().forEach((token, idx) => {
    const key = `${cfg.network.id}:${token.address || token.mint}`;
    const apply = (formatted) => {
      const el = document.getElementById(`stable-amt-${idx}`);
      if (el) el.innerHTML = `${esc(formatted)} <span class="a-sym">${esc(token.symbol)}</span>`;
    };
    if (tokenTotals.has(key)) { apply(tokenTotals.get(key)); return; }
    const prevTab = tab;
    // tokenTotal reads the global tab for SPL vs ERC-20; stables here are ERC-20.
    tab = "evm";
    tokenTotal(token, cfg).then(({ formatted }) => {
      tokenTotals.set(key, formatted); apply(formatted);
    }).catch(() => {
      const el = document.getElementById(`stable-amt-${idx}`);
      if (el) el.textContent = "—";
    }).finally(() => { tab = prevTab; });
  });
}
async function evmTotalOn(network) {
  const shown = shownIndices(rotation, "evm");
  const cfg = configFor("evm");
  const parts = await Promise.all(shown.map(async (i) => {
    try { return Number((await getBalance(network, cfg.addressAt(i))).formatted); }
    catch { return 0; }
  }));
  return parts.reduce((a, b) => a + b, 0).toFixed(6);
}
function loadCryptoTotals() {
  const bnbNet = NETWORKS.find((n) => n.id === "bnb");
  const ethNet = evmNetwork.id === "bnb" ? NETWORKS.find((n) => n.id === "ethereum") : evmNetwork;
  const jobs = [
    ["eth", () => evmTotalOn(ethNet), ethNet.symbol],
    ["bnb", () => evmTotalOn(bnbNet), "BNB"],
  ];
  for (const [id, fn, symbol] of jobs) {
    fn().then((amount) => {
      const el = document.getElementById(`asset-amt-${id}`);
      if (el) el.innerHTML = `${esc(amount)} <span class="a-sym">${esc(symbol)}</span>`;
    }).catch(() => {
      const el = document.getElementById(`asset-amt-${id}`);
      if (el) el.textContent = "—";
    });
  }
}
function homeSections(cfg) {
  const bnbNet = NETWORKS.find((n) => n.id === "bnb");
  const ethNet = evmNetwork.id === "bnb" ? NETWORKS.find((n) => n.id === "ethereum") : evmNetwork;
  const cryptoRows = [
    { id: "btc", name: "Bitcoin", sub: btcNetwork.name },
    { id: "eth", name: "Ethereum", sub: ethNet.name },
    { id: "sol", name: "Solana", sub: solNetwork.name },
    { id: "bnb", name: "BNB Chain", sub: bnbNet.name },
  ];
  const extraTokens = tab === "btc" ? [] :
    tokensForNetwork(tab, cfg.network.id).filter((t) => !t.stable);
  return `
  <section class="home-section">
    <h3>${esc(tr("stablecoins"))}</h3>
    ${stableTokens().map((token, idx) => `
      <button class="asset home-asset" data-stable="${idx}">
        ${tokenIcon(token)}
        <span class="a-name">${esc(token.symbol)}</span>
        ${sparkline(token.symbol)}
        <span class="a-val"><span class="a-amt" id="stable-amt-${idx}">…</span>
        <br><span class="a-sub">${esc(evmNetwork.name)}</span></span>
      </button>`).join("")}
  </section>
  <section class="home-section">
    <h3>${esc(tr("crypto"))}</h3>
    ${cryptoRows.map((a) => `
      <button class="asset home-asset" data-crypto="${a.id}">
        <span class="coin coin-${a.id === "eth" || a.id === "bnb" ? "evm" : a.id}">${a.id === "bnb"
          ? `<span class="bnb-mark">◆</span>` : CHAIN_MARK[a.id === "eth" ? "evm" : a.id]}</span>
        <span class="a-name">${esc(a.name)}</span>
        ${sparkline(a.name)}
        <span class="a-val"><span class="a-amt" id="asset-amt-${a.id}">…</span>
        <br><span class="a-sub">${esc(a.sub)}</span></span>
      </button>`).join("")}
    ${extraTokens.map((token) => {
      const idx = tokensForNetwork(tab, cfg.network.id).indexOf(token);
      return `
      <button class="asset home-asset" data-token="${idx}">
        ${tokenIcon(token)}
        <span class="a-name">${esc(token.symbol)}</span>
        ${sparkline(token.symbol)}
        <span class="a-val"><span class="a-amt" id="token-amt-${idx}">…</span>
        <br><span class="a-sub">${esc(token.name)}</span></span>
      </button>`;
    }).join("")}
    ${tab !== "btc" ? `
    <div class="add-token">
      <label for="custom-token">${esc(tr("contractAddress"))}</label>
      <div class="row">
        <input id="custom-token" autocomplete="off" spellcheck="false" placeholder="${tab === "sol" ? "Mint address" : "0x…"}" />
        <button class="small" id="add-token">${esc(tr("addToken"))}</button>
      </div>
      <div id="add-token-msg"></div>
    </div>` : ""}
  </section>`;
}

function settingsMain(cfg) {
  const words = settingsSeedShown && mnemonic ? mnemonic.split(" ") : [];
  return `
  <div class="settings-head settings-head-main">
    <button type="button" class="hero-logo logo-btn avatar-round" data-logo-settings aria-label="${esc(tr("settings"))}">${avatarHtml()}</button>
    <div><h2>${esc(tr("settings"))}</h2><p>${esc(tr("settingsSub"))}</p></div>
  </div>
  <section class="card settings-card-main">
    <section class="settings-sec">
      <h3>${esc(tr("profilePhoto"))}</h3>
      <div class="avatar-row">
        <span class="avatar-preview">${avatarHtml()}</span>
        <div class="avatar-actions">
          <label class="small avatar-upload" for="avatar-file">${esc(avatarData ? tr("changePhoto") : tr("uploadPhoto"))}</label>
          <input id="avatar-file" type="file" accept="image/*" hidden />
          ${avatarData ? `<button class="small ghost" id="avatar-remove">${esc(tr("removePhoto"))}</button>` : ""}
        </div>
      </div>
      <p>${esc(tr("profilePhotoBody"))}</p>
      <div id="avatar-msg"></div>
    </section>
    ${settingsInfoSections(cfg)}
    <section class="settings-sec">
      <h3>${esc(tr("security"))}</h3>
      <p>${esc(tr("autoLockExplain"))}</p>
      <h4>${esc(tr("changePassword"))}</h4>
      <label for="pw-current">${esc(tr("currentPassword"))}</label>
      <input id="pw-current" type="password" autocomplete="current-password" />
      <label for="pw-new">${esc(tr("newPassword"))}</label>
      <input id="pw-new" type="password" autocomplete="new-password" />
      <label for="pw-new2">${esc(tr("repeatPassword"))}</label>
      <input id="pw-new2" type="password" autocomplete="new-password" />
      <button class="primary" id="change-pw">${esc(tr("changePassword"))}</button>
      <div id="change-pw-msg"></div>
      <h4>${esc(tr("backupSeed"))}</h4>
      <p>${esc(tr("backupSeedBody"))}</p>
      ${settingsSeedShown ? `
        <div class="words">${words.map((w, i) => `<span><b>${i + 1}</b>${esc(w)}</span>`).join("")}</div>
        <button class="ghost" id="hide-seed">${esc(tr("hideSeed"))}</button>`
      : `
        <label for="pw-seed">${esc(tr("enterPasswordToShow"))}</label>
        <input id="pw-seed" type="password" autocomplete="current-password" />
        <button class="primary" id="show-seed">${esc(tr("showSeed"))}</button>
        <div id="show-seed-msg"></div>`}
    </section>
    <section class="settings-sec">
      <div class="settings-row"><span class="s-t">${esc(tr("addresses"))}</span>
        <button class="small" data-settings-go="addresses">${esc(tr("viewAddresses"))}</button></div>
      <div class="settings-row"><span class="s-t">${esc(tr("foundation"))}</span>
        <button class="small" data-settings-go="foundation">${esc(tr("viewFoundation"))}</button></div>
      <p>${esc(tr("zeroFee"))}</p>
      ${donationAddressFor(tab) ? "" : `<p>${esc(tr("donateNotOpen"))}</p>`}
    </section>
  </section>`;
}
function wireSettings() {
  const avatarInput = document.getElementById("avatar-file");
  if (avatarInput) avatarInput.onchange = async () => {
    const file = avatarInput.files?.[0];
    if (!file) return;
    try {
      // Cropped/resized locally; stored in localStorage only, never uploaded.
      const dataUrl = await avatarDataUrlFromFile(file);
      if (!saveAvatar(dataUrl)) throw new Error("storage");
      avatarData = dataUrl;
      renderDashboard(tr("photoSaved"));
    } catch {
      const msg = document.getElementById("avatar-msg");
      if (msg) msg.innerHTML = `<div class="error">${esc(tr("photoError"))}</div>`;
    }
  };
  const avatarRemove = document.getElementById("avatar-remove");
  if (avatarRemove) avatarRemove.onclick = () => {
    removeAvatar();
    avatarData = null;
    renderDashboard(tr("photoRemoved"));
  };
  const changeBtn = document.getElementById("change-pw");
  if (changeBtn) changeBtn.onclick = async () => {
    const msg = document.getElementById("change-pw-msg");
    const current = document.getElementById("pw-current").value;
    const next = document.getElementById("pw-new").value;
    const next2 = document.getElementById("pw-new2").value;
    const epoch = lockEpoch;
    try {
      if (next.length < 8) throw new Error("Password must be at least 8 characters.");
      if (next !== next2) throw new Error("Passwords do not match.");
      // Verify the current password against the stored vault before
      // re-encrypting; the seed itself never changes.
      const phrase = await decryptVault(loadVault(), current);
      if (phrase !== mnemonic) throw new Error("Wrong password. Please try again.");
      const vault = await encryptVault(mnemonic, next);
      if (epoch !== lockEpoch || !mnemonic) return; // auto-locked meanwhile
      saveVault(vault);
      msg.innerHTML = `<div class="ok">${esc(tr("passwordChanged"))}</div>`;
      for (const id of ["pw-current", "pw-new", "pw-new2"]) document.getElementById(id).value = "";
    } catch (e) {
      if (msg) msg.innerHTML = `<div class="error">${esc(e.message)}</div>`;
    }
  };
  const showBtn = document.getElementById("show-seed");
  if (showBtn) showBtn.onclick = async () => {
    const msg = document.getElementById("show-seed-msg");
    const pw = document.getElementById("pw-seed").value;
    const epoch = lockEpoch;
    try {
      const phrase = await decryptVault(loadVault(), pw);
      if (epoch !== lockEpoch || !mnemonic) return;
      if (phrase !== mnemonic) throw new Error("Wrong password. Please try again.");
      settingsSeedShown = true;
      renderDashboard();
    } catch (e) {
      if (msg) msg.innerHTML = `<div class="error">${esc(e.message)}</div>`;
    }
  };
  const hideBtn = document.getElementById("hide-seed");
  if (hideBtn) hideBtn.onclick = () => { settingsSeedShown = false; renderDashboard(); };
  document.querySelectorAll("[data-settings-go]").forEach((b) => {
    b.onclick = () => { settingsSeedShown = false; view = b.dataset.settingsGo; renderDashboard(); };
  });
}

/* ---------------- AI Agent trading (proposal only) ----------------
 * The agent proposes; the user decides. Paper mode simulates trades.
 * Live confirmation saves an approved plan only — no swap route is
 * integrated yet, so no funds move and the UI says so plainly. */
function agentReason(p) {
  const vars = {
    coin: p.coin, change: Math.abs(p.change24h).toFixed(1),
    strategy: tr(agentSettings.strategy),
  };
  return tr(p.reason === "dip" ? "reasonDip" : p.reason === "rise" ? "reasonRise" : "reasonHold", vars);
}
function agentMain() {
  const s = agentSettings;
  return `
  <div class="settings-head settings-head-main">
    <span class="hero-logo agent-hero" aria-hidden="true">${ICON.robot}</span>
    <div><h2>${esc(tr("agentTitle"))}</h2><p>${esc(tr("agentSub"))}</p></div>
  </div>
  <div class="warn agent-risk"><strong>${esc(tr("agentRisk"))}</strong></div>
  <section class="card settings-card-main">
    <section class="settings-sec">
      <label for="agent-strategy">${esc(tr("strategy"))}</label>
      <select id="agent-strategy">
        ${["conservative", "balanced", "aggressive"].map((k) =>
          `<option value="${k}" ${s.strategy === k ? "selected" : ""}>${esc(tr(k))}</option>`).join("")}
      </select>
      <label for="agent-max">${esc(tr("maxPerTrade"))}</label>
      <input id="agent-max" inputmode="decimal" value="${s.maxPerTradeUsd}" />
      <label for="agent-daily">${esc(tr("maxDaily"))}</label>
      <input id="agent-daily" inputmode="decimal" value="${s.maxDailyUsd}" />
      <h4>${esc(tr("allowedCoins"))}</h4>
      <div class="agent-coins">
        ${AGENT_COINS.map((c) => `
          <label class="agent-coin"><input type="checkbox" data-agent-coin="${c.symbol}"
            ${s.allowed.includes(c.symbol) ? "checked" : ""} /> ${c.symbol}</label>`).join("")}
      </div>
      <label class="agent-paper"><input type="checkbox" id="agent-paper" ${s.paperMode ? "checked" : ""} />
        ${esc(tr("paperMode"))}</label>
      ${s.paperMode ? `<p>${esc(tr("paperBalance"))}: ${Object.entries(agentPaper.balances)
        .map(([k, v]) => `${Number(v).toFixed(k === "USDT" || k === "USDC" || k === "DAI" ? 2 : 6)} ${k}`).join(" · ") || "—"}</p>` : ""}
      <button class="primary" id="agent-analyze">${esc(tr("analyze"))}</button>
      <div id="agent-msg"></div>
    </section>
    <section class="settings-sec">
      <h3>${esc(tr("proposals"))}</h3>
      ${agentProposals.length ? agentProposals.map((p, i) => `
        <div class="proposal">
          <div class="proposal-head">
            <strong>${esc(tr(p.action))} ${esc(p.coin)}</strong>
            <span class="a-sub">$${p.priceUsd.toLocaleString()} · ${p.change24h >= 0 ? "+" : ""}${p.change24h.toFixed(1)}% 24h</span>
          </div>
          <p>${esc(agentReason(p))}</p>
          ${p.action !== "hold" ? `
            <p>${esc(tr("estReceive", {
              amount: p.estReceive.toFixed(p.action === "buy" ? 6 : 2),
              coin: p.action === "buy" ? p.coin : p.withCoin,
            }))}</p>
            <div class="row">
              <button class="small primary" data-agent-confirm="${i}">${esc(tr("confirmTrade"))} · $${p.amountUsd}</button>
              <button class="small ghost" data-agent-reject="${i}">${esc(tr("rejectTrade"))}</button>
            </div>` : ""}
        </div>`).join("")
      : `<p>${esc(tr("noProposals"))}</p>`}
    </section>
    ${agentPaper.history.length ? `
    <section class="settings-sec">
      <h3>${esc(tr("agentHistory"))}</h3>
      ${agentPaper.history.slice(0, 10).map((h) =>
        `<p class="a-sub">${esc(h.at.slice(0, 10))} · ${esc(tr(h.action))} ${esc(h.coin)} · $${h.amountUsd} (paper)</p>`).join("")}
    </section>` : ""}
  </section>`;
}
function readAgentSettingsFromUi() {
  agentSettings = saveAgentSettings({
    strategy: document.getElementById("agent-strategy")?.value,
    maxPerTradeUsd: document.getElementById("agent-max")?.value,
    maxDailyUsd: document.getElementById("agent-daily")?.value,
    allowed: [...document.querySelectorAll("[data-agent-coin]:checked")].map((b) => b.dataset.agentCoin),
    paperMode: document.getElementById("agent-paper")?.checked,
  });
}
function wireAgent() {
  const analyzeBtn = document.getElementById("agent-analyze");
  if (!analyzeBtn) return;
  const persist = () => { readAgentSettingsFromUi(); };
  for (const id of ["agent-strategy", "agent-max", "agent-daily", "agent-paper"]) {
    const el = document.getElementById(id);
    if (el) el.onchange = () => { persist(); renderDashboard(); };
  }
  document.querySelectorAll("[data-agent-coin]").forEach((b) => { b.onchange = persist; });
  analyzeBtn.onclick = async () => {
    persist();
    const msg = document.getElementById("agent-msg");
    const epoch = lockEpoch;
    if (msg) msg.innerHTML = `<p>${esc(tr("analyzing"))}</p>`;
    try {
      const prices = await fetchPrices();
      if (epoch !== lockEpoch || !mnemonic) return;
      agentProposals = analyze(prices, agentSettings);
      renderDashboard();
    } catch {
      if (msg) msg.innerHTML = `<div class="error">${esc(tr("pricesUnavailable"))}</div>`;
    }
  };
  document.querySelectorAll("[data-agent-reject]").forEach((b) => {
    b.onclick = () => {
      agentProposals.splice(Number(b.dataset.agentReject), 1);
      renderDashboard();
    };
  });
  document.querySelectorAll("[data-agent-confirm]").forEach((b) => {
    b.onclick = () => {
      const p = agentProposals[Number(b.dataset.agentConfirm)];
      if (!p) return;
      // Explicit confirmation step — the agent never trades by itself.
      const ok = window.confirm(
        `${tr("confirmTradeTitle")}\n\n${tr("confirmTradeBody", {
          action: tr(p.action), coin: p.coin, amount: p.amountUsd, withCoin: p.withCoin,
        })}\n\n${tr("agentRisk")}`);
      if (!ok) return;
      agentProposals = agentProposals.filter((x) => x !== p);
      if (agentSettings.paperMode) {
        try {
          agentPaper = savePaper(applyPaperTrade(agentPaper, p));
          renderDashboard(tr("paperDone"));
        } catch (e) {
          renderDashboard(e.message, true);
        }
      } else {
        // Honest state: no swap execution integrated yet.
        renderDashboard(tr("liveReviewOnly"));
      }
    };
  });
}

function renderDashboard(message = "", isError = false) {
  const cfg = chainConfig();
  const cur = currentIndex(rotation, cfg.key);
  const curAddress = cfg.addressAt(cur);
  const assetName = ASSETS.find((a) => a.id === tab).name;
  const mainnetWarn =
    `<div class="warn"><strong><span class="dot dot-danger" aria-hidden="true"></span> ${esc(tr("mainnetWarn", { network: cfg.network.name }))}</strong></div>`;

  const panel = view === "agent" ? `
    <div class="card panel" id="panel">
      <h2>${esc(tr("aiAgent"))}</h2>
      <p>${esc(tr("agentSub"))}</p>
      <p><strong>${esc(tr("paperMode"))}${agentSettings.paperMode ? "" : " —"}</strong></p>
      <p>${esc(tr("strategy"))}: ${esc(tr(agentSettings.strategy))} · $${agentSettings.maxPerTradeUsd} / $${agentSettings.maxDailyUsd}</p>
    </div>`
    : view === "foundation" || view === "settings" ? foundationCard(cfg)
    : view === "send" ? `
    <div class="card panel send-panel" id="panel">
      <div class="send-head">
        <div class="coin coin-${tab}">${CHAIN_MARK[tab]}</div>
        <div>
          <h2>${esc(tr("sendTitle", { symbol: curSymbol(cfg) }))}</h2>
          <p>${esc(cfg.network.name)}</p>
        </div>
      </div>
      ${tab !== "btc" ? `
      <label for="from">${esc(tr("fromAddress"))}</label>
      <select id="from">
        ${shownIndices(rotation, cfg.key).map((i) =>
          `<option value="${i}" ${sendFromIndex[tab] === i ? "selected" : ""}>#${i} — ${esc(short(cfg.addressAt(i)))}</option>`).join("")}
      </select>
      <p>${esc(tr("freshNote"))}</p>` :
      `<p>${esc(tr("btcSendNote"))}</p>`}
      <label for="to">${esc(tr("recipient"))}</label>
      <input id="to" autocomplete="off" spellcheck="false" placeholder="${tab === "evm" ? "0x…" : tab === "btc" ? "bc1…" : "Solana address"}" />
      <div class="amount-display">
        <span id="amount-display">0</span><span class="amount-sym">${esc(curSymbol(cfg))}</span>
      </div>
      <p class="available">${esc(tr("available"))}: <span id="available-amt">…</span></p>
      <div class="chips">
        <span class="chip">${esc(tr("freshAddressOn"))}</span>
        <span class="chip">${esc(tr("zeroFeeShort"))}</span>
        <span class="chip">${esc(tr("autoLockOn"))}</span>
      </div>
      <input id="amount" inputmode="decimal" placeholder="0.01" aria-label="${esc(tr("amount", { symbol: curSymbol(cfg) }))}" />
      <div class="keypad" aria-hidden="false">
        ${["1","2","3","4","5","6","7","8","9",".","0","⌫"].map((k) =>
          `<button type="button" data-key="${k}" aria-label="${k === "⌫" ? "Delete" : k}">${k}</button>`).join("")}
      </div>
      <button class="primary" id="review">${esc(tr("review"))}</button>
      <div id="send-msg"></div>
    </div>`
    : view === "addresses" ? `
    <div class="card panel" id="panel">
      <div class="panel-title"><h2>${esc(tr("yourAddresses"))}</h2></div>
      <p>${esc(cfg.network.name)} · ${esc(cfg.pathAt(cur))}</p>
      <div id="history-area"><p>${esc(tr("loadingBalances"))}</p></div>
    </div>`
    : `
    <div class="card panel qr-panel" id="panel">
      <div class="qr-title">
        <span class="coin coin-${tab}">${CHAIN_MARK[tab]}</span>
        <h2>${esc(tr("onNetwork", { symbol: curSymbol(cfg), network: cfg.network.name }))}</h2>
      </div>
      <p class="qr-sub">Mainnet · ${esc(tr("zeroFeeShort"))}</p>
      <img class="qr" id="qr" alt="QR code for your receiving address" />
      <div class="addr qr-addr">${esc(curAddress)}</div>
      <p class="qr-caption">${esc(tr("freshPrivateCaption"))}</p>
      ${selectedToken ? `<p class="qr-caption">${esc(tr("tokenNote"))}</p>` : ""}
      <div class="row">
        <button class="small" id="copy">${esc(tr("copyAddress"))}</button>
        <span class="spacer"></span>
        <a target="_blank" rel="noopener" href="${explorerAddressUrl(cfg, curAddress)}">${esc(tr("explorer"))}</a>
      </div>
    </div>`;

  const detail = view === "detail" ? `
    <section class="card detail-card">
      <div class="detail-head">
        <span class="coin coin-${tab}">${CHAIN_MARK[tab]}</span>
        <div>
          <div class="a-name">${esc(selectedToken ? selectedToken.name : assetName)}</div>
          <div class="a-sub">${esc(curSymbol(cfg))} · ${esc(cfg.network.name)}</div>
        </div>
        <button class="small detail-back" data-view="receive">${esc(tr("back"))}</button>
      </div>
      <div class="balance" id="detail-balance"><span class="balance-loading">—.——</span></div>
      <p class="balance-status">${esc(tr("freshAddressOn"))}<span class="sep">·</span>${esc(tr("zeroFeeShort"))}</p>
      <div class="range-row" role="tablist" aria-label="Chart range">
        ${["1D","1W","1M","1Y","Max"].map((r) =>
          `<button data-range="${r}" class="${chartRange === r ? "active" : ""}">${r}</button>`).join("")}
      </div>
      ${illustrativeChart(chartRange)}
      <p class="chart-note">${esc(tr("illustrativeChart"))}</p>
      <h3 class="overview-title">${esc(tr("overview"))}</h3>
      <table>
        <tr><th>${esc(tr("network"))}</th><td>${esc(cfg.network.name)}</td></tr>
        <tr><th>Symbol</th><td>${esc(cfg.network.symbol)}</td></tr>
        <tr><th>${esc(tr("addresses"))}</th><td class="mono">${esc(short(curAddress))} · #${cur}</td></tr>
        <tr><th>Derivation</th><td class="mono">${esc(cfg.pathAt(cur))}</td></tr>
      </table>
      <div class="actions">
        <button class="act-receive" data-view="receive">${ICON.receive}${esc(tr("receivePrivately"))}</button>
        <button class="act-send" data-view="send">${ICON.send}${esc(tr("send"))}</button>
      </div>
    </section>` : "";

  app.innerHTML = `${header()}
  <div class="shell">
    <nav class="sidebar" aria-label="Wallet">
      <button type="button" class="sidebar-logo" data-logo-settings aria-label="${esc(tr("openSettings"))}" title="${esc(tr("settings"))}">
        <span class="mark">${LOGO_SVG}</span><span>OS Wallet</span>${ICON.gear}
      </button>
      ${sideNavItems().map(([id, label, icon]) =>
        `<button data-nav="${id}" class="${isNavActive(id) ? "active" : ""}">${icon}<span>${esc(label)}</span></button>`).join("")}
      <div class="side-note">${ICON.shield}<span>${esc(tr("zeroFeeShort"))}</span></div>
    </nav>
    <div class="dash">
      <div class="dash-main ${hideBalance ? "hide-bal" : ""}">
      ${view === "settings" ? settingsMain(cfg) : view === "agent" ? agentMain() : `
        <div class="account">
          <button type="button" class="avatar logo-btn" data-logo-settings aria-label="${esc(tr("openSettings"))}" title="${esc(tr("settings"))}">${avatarHtml()}</button>
          <button type="button" class="who-btn" id="open-sheet" aria-haspopup="dialog">
            <span class="who">OS Wallet</span>
            <span class="net"><span class="dot dot-live" aria-hidden="true"></span>${esc(cfg.network.name)}${ICON.chev}</span>
          </button>
          <button type="button" class="eye-btn" id="toggle-hide" aria-label="${esc(hideBalance ? tr("showBalance") : tr("hideBalance"))}">${ICON.eye}</button>
        </div>
        <div class="balance-hero">
          <div class="balance-label">
            <span>${esc(selectedToken ? selectedToken.name : assetName)}</span>
            <button class="small refresh" id="refresh">${esc(tr("refresh"))}</button>
          </div>
          <div id="balance-area"><div class="balance"><span class="balance-loading">—.——</span></div></div>
          <p class="balance-status">Mainnet<span class="sep">·</span>${esc(tr("freshAddressOn"))}<span class="sep">·</span>${esc(tr("zeroFeeShort"))}</p>
        </div>
        <div class="actions">
          <button class="act-receive" data-view="receive">${ICON.receive}${esc(tr("receivePrivately"))}</button>
          <button class="act-send" data-view="send">${ICON.send}${esc(tr("send"))}</button>
        </div>
        ${detail}
        ${homeSections(cfg)}
      `}
      </div>
      <aside class="dash-side">
        <div class="viewtabs" role="tablist">
          ${[["receive", tr("receive")], ["send", tr("send")], ["agent", tr("aiAgent")], ["addresses", tr("addresses")], ["foundation", tr("foundation")], ["settings", tr("settings")]].map(([id, label]) =>
            `<button data-view="${id}" class="${view === id ? "active" : ""}">${esc(label)}</button>`).join("")}
        </div>
        ${mainnetWarn}
        ${panel}
        ${message ? `<div class="${isError ? "error" : "ok"}">${message}</div>` : ""}
      </aside>
    </div>
  </div>
  ${sheetOpen ? `
  <div class="sheet-backdrop" id="sheet-backdrop">
    <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(tr("chooseNetwork"))}">
      <div class="sheet-grab" aria-hidden="true"></div>
      <div class="sheet-head">
        <button class="sheet-close" id="close-sheet" aria-label="${esc(tr("back"))}">←</button>
        <h2>${esc(tr("chooseNetwork"))}</h2>
        <span class="sheet-spacer"></span>
      </div>
      <p class="sheet-note">${esc(assetName)} · ${esc(tr("zeroFeeShort"))}</p>
      ${cfg.networks.map((n) => `
        <button class="net-row ${n.id === cfg.network.id ? "active" : ""}" data-network="${n.id}">
          <span class="coin coin-${tab}">${CHAIN_MARK[tab]}</span>
          <span class="net-name">${esc(n.name)}</span>
          <span class="net-meta">
            <span class="net-fee">${esc(tr("zeroFeeShort"))}</span>
            <span class="net-kind">Mainnet · ${esc(n.symbol)}</span>
          </span>
          ${ICON.chev}
        </button>`).join("")}
    </div>
  </div>` : ""}
  <nav class="bottomnav" aria-label="Wallet">
    ${navItems().map(([id, label, icon]) =>
      `<button data-nav="${id}" class="${isNavActive(id) ? "active" : ""}">${icon}<span>${esc(label)}</span></button>`).join("")}
  </nav>
  <p class="footer">${esc(tr("privacyFooter"))} Derivation: ${esc(cfg.pathAt(cur))}</p>`;

  rerender = () => renderDashboard(message, isError);
  wireLanguage();
  wireSettings();
  wireAgent();
  const goView = (next) => {
    if (next === "home") next = "home";
    if (next !== "settings") settingsSeedShown = false;
    view = next;
    if (view === "receive") openReceive(); // every Receive click = fresh address
    sheetOpen = false;
    renderDashboard();
    if (window.innerWidth <= 900 && (view === "send" || view === "addresses" || view === "foundation")) {
      document.getElementById("panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };
  document.querySelectorAll("[data-view]").forEach((b) => { b.onclick = () => goView(b.dataset.view); });
  document.querySelectorAll("[data-nav]").forEach((b) => { b.onclick = () => goView(b.dataset.nav); });
  document.querySelectorAll("[data-asset]").forEach((b) => {
    b.onclick = () => {
      tab = b.dataset.asset; pendingSend = null; selectedToken = null; view = "detail"; sheetOpen = false;
      renderDashboard();
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
  });
  document.querySelectorAll("[data-token]").forEach((b) => {
    b.onclick = () => {
      selectedToken = tokensForNetwork(tab, cfg.network.id)[Number(b.dataset.token)];
      pendingSend = null; view = "detail"; sheetOpen = false;
      renderDashboard();
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
  });
  const addTokenBtn = document.getElementById("add-token");
  if (addTokenBtn) addTokenBtn.onclick = async () => {
    const input = document.getElementById("custom-token");
    const msg = document.getElementById("add-token-msg");
    try {
      const token = tab === "sol"
        ? await fetchSplMetadata(cfg.network, input.value)
        : await fetchErc20Metadata(cfg.network, input.value.trim());
      saveCustomToken(cfg.network.id, token);
      selectedToken = token; view = "detail";
      renderDashboard();
    } catch (e) {
      if (msg) msg.innerHTML = `<div class="error">${esc(e.message)}</div>`;
    }
  };
  document.querySelectorAll("[data-range]").forEach((b) => {
    b.onclick = () => { chartRange = b.dataset.range; renderDashboard(); };
  });
  const openSheet = document.getElementById("open-sheet");
  if (openSheet) openSheet.onclick = () => { sheetOpen = true; renderDashboard(); };
  const closeSheet = () => { sheetOpen = false; renderDashboard(); };
  const closeBtn = document.getElementById("close-sheet");
  if (closeBtn) closeBtn.onclick = closeSheet;
  const backdrop = document.getElementById("sheet-backdrop");
  if (backdrop) backdrop.onclick = (e) => { if (e.target === backdrop) closeSheet(); };
  document.querySelectorAll("[data-network]").forEach((b) => {
    b.onclick = () => {
      const prevKey = currentChainKey();
      cfg.setNetwork(cfg.networks.find((n) => n.id === b.dataset.network));
      // Switching chain family while Receive is open counts as a Receive
      // open for that chain. EVM network switches share addresses, so
      // they must not burn a new index.
      if (view === "receive" && currentChainKey() !== prevKey) openReceive();
      selectedToken = null;
      sheetOpen = false;
      renderDashboard();
    };
  });
  const donateBtn = document.getElementById("donate");
  if (donateBtn) donateBtn.onclick = () => startDonation(cfg);
  if (document.getElementById("qr")) {
    QRCode.toDataURL(curAddress, { width: 440, margin: 1 })
      .then((url) => { const img = document.getElementById("qr"); if (img) img.src = url; })
      .catch(() => {});
  }
  const copyBtn = document.getElementById("copy"); if (copyBtn) copyBtn.onclick = async (e) => {
    await navigator.clipboard.writeText(curAddress);
    e.target.textContent = tr("copied");
    setTimeout(() => { e.target.textContent = tr("copyAddress"); }, 1500);
  };
  const fromSel = document.getElementById("from");
  if (fromSel) fromSel.onchange = (e) => { sendFromIndex[tab] = Number(e.target.value); };
  const amountInput = document.getElementById("amount");
  const amountDisplay = document.getElementById("amount-display");
  const syncAmount = () => {
    if (amountDisplay) amountDisplay.textContent = amountInput.value || "0";
  };
  if (amountInput) amountInput.oninput = syncAmount;
  document.querySelectorAll("[data-key]").forEach((b) => {
    b.onclick = () => {
      if (!amountInput) return;
      const k = b.dataset.key;
      if (k === "⌫") amountInput.value = amountInput.value.slice(0, -1);
      else if (k === ".") { if (!amountInput.value.includes(".")) amountInput.value += amountInput.value ? "." : "0."; }
      else amountInput.value = (amountInput.value === "0" ? "" : amountInput.value) + k;
      syncAmount();
    };
  });
  const reviewBtn = document.getElementById("review"); if (reviewBtn) reviewBtn.onclick = () => reviewSend(cfg);
  const refreshBtn = document.getElementById("refresh");
  if (refreshBtn) refreshBtn.onclick = () => { assetTotals.clear(); tokenTotals.clear(); renderDashboard(); };
  const eyeBtn = document.getElementById("toggle-hide");
  if (eyeBtn) eyeBtn.onclick = () => { hideBalance = !hideBalance; renderDashboard(); };
  document.querySelectorAll("[data-stable]").forEach((b) => {
    b.onclick = () => {
      tab = "evm";
      selectedToken = stableTokens()[Number(b.dataset.stable)];
      pendingSend = null; view = "detail"; sheetOpen = false;
      renderDashboard();
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
  });
  document.querySelectorAll("[data-crypto]").forEach((b) => {
    b.onclick = () => {
      const id = b.dataset.crypto;
      if (id === "bnb") { tab = "evm"; evmNetwork = NETWORKS.find((n) => n.id === "bnb"); }
      else if (id === "eth") {
        tab = "evm";
        if (evmNetwork.id === "bnb") evmNetwork = NETWORKS.find((n) => n.id === "ethereum");
      } else tab = id;
      pendingSend = null; selectedToken = null; view = "detail"; sheetOpen = false;
      renderDashboard();
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
  });
  loadBalances(cfg);
  loadAssetTotals();
  loadCryptoTotals();
  loadStableBalances();
  loadTokenBalances(cfg);
}

function short(addr) {
  return addr.length > 18 ? `${addr.slice(0, 10)}…${addr.slice(-6)}` : addr;
}

function explorerAddressUrl(cfg, address) {
  if (tab === "sol") return `${cfg.network.explorer}/address/${address}${cfg.network.explorerSuffix}`;
  if (tab === "btc") return `${cfg.network.explorer}/address/${address}`;
  return `${cfg.network.explorer}/address/${address}`;
}
function explorerTxUrl(cfg, hash) {
  if (tab === "sol") return `${cfg.network.explorer}/tx/${hash}${cfg.network.explorerSuffix}`;
  return `${cfg.network.explorer}/tx/${hash}`;
}

async function loadBalances(cfg) {
  const area = document.getElementById("balance-area");
  const history = document.getElementById("history-area");
  if (!area) return;
  const shown = shownIndices(rotation, cfg.key);
  const cur = currentIndex(rotation, cfg.key);
  try {
    let rows, totalAmount;
    if (tab === "btc") {
      // Gap-limit scan: shown addresses + lookahead, so earlier funds show up.
      const accounts = scanIndices(rotation, cfg.key)
        .map((i) => btcAccountFromMnemonic(mnemonic, btcNetwork, i));
      const scan = await btcScanBalances(btcNetwork, accounts);
      rows = scan.rows
        .filter((r) => shown.includes(r.account.index) || (r.sats !== null && r.sats > 0n))
        .map((r) => ({
          index: r.account.index, address: r.account.address,
          balance: r.formatted === null ? "—" : `${r.formatted} ${btcNetwork.symbol}`,
        }));
      totalAmount = scan.totalFormatted;
    } else {
      rows = await Promise.all(shown.map(async (i) => {
        try {
          const b = await balanceAt(cfg, i);
          return { index: i, address: cfg.addressAt(i), balance: `${b.formatted} ${b.symbol}`, value: Number(b.formatted) };
        } catch {
          return { index: i, address: cfg.addressAt(i), balance: "—", value: 0 };
        }
      }));
      totalAmount = rows.reduce((sum, r) => sum + r.value, 0).toFixed(6);
    }
    if (!document.getElementById("balance-area")) return;
    area.innerHTML = `<div class="balance">${balanceHtml(totalAmount, cfg.network.symbol)}</div>`;
    const detailBal = document.getElementById("detail-balance");
    if (detailBal) detailBal.innerHTML = balanceHtml(totalAmount, cfg.network.symbol);
    const avail = document.getElementById("available-amt");
    if (avail) avail.textContent = `${totalAmount} ${cfg.network.symbol}`;
    const assetAmt = document.getElementById(`asset-amt-${tab}`);
    if (assetAmt) assetAmt.innerHTML = `${esc(totalAmount)} <span class="a-sym">${esc(cfg.network.symbol)}</span>`;
    assetTotals.set(`${tab}:${cfg.network.id}`, { amount: totalAmount, symbol: cfg.network.symbol });
    if (selectedToken) {
      const tt = await tokenTotal(selectedToken, cfg);
      if (!document.getElementById("balance-area")) return;
      area.innerHTML = `<div class="balance">${balanceHtml(tt.formatted, selectedToken.symbol)}</div>`;
      if (detailBal) detailBal.innerHTML = balanceHtml(tt.formatted, selectedToken.symbol);
      if (avail) avail.textContent = `${tt.formatted} ${selectedToken.symbol}`;
    }
    if (history) history.innerHTML = `
      <table><tr><th>#</th><th>${esc(tr("addresses"))}</th><th>${esc(tr("balance"))}</th><th></th></tr>
      ${rows.map((r) => `<tr>
        <td>${r.index}</td>
        <td class="mono">${esc(r.address)}</td>
        <td>${esc(r.balance)}</td>
        <td>${r.index === cur ? `<span class="badge">${esc(tr("receiving"))}</span>` : `<span class="badge old">${esc(tr("previous"))}</span>`}</td>
      </tr>`).join("")}
      </table>
      ${tab === "btc" ? `<p>Scanned ${GAP_LIMIT} addresses beyond the latest shown (gap limit), so funds sent to any earlier address are included.</p>` : ""}`;
  } catch (e) {
    if (area) area.innerHTML = `<div class="error">Could not load balance: ${esc(e.message)}</div>`;
  }
}

/* ---------------- Foundation: voluntary donations only ----------------
 * The wallet charges no fee. The foundation is funded only by voluntary
 * donations, and the donate action stays gated (disabled) until the
 * foundation multisig addresses are published in src/foundation.js.
 */

function foundationCard(cfg) {
  const address = donationAddressFor(tab);
  return `<div class="card panel" id="panel">
    <h2>${esc(tr("foundationTitle"))}</h2>
    <p>${esc(tr("reserveBody"))}</p>
    <p>${esc(tr("donateInvite"))}</p>
    <p><strong>${esc(tr("zeroFee"))}</strong></p>
    ${address
      ? `<div class="addr">${esc(address)}</div>`
      : `<p>${esc(tr("donateNotOpen"))}</p>`}
    <button class="primary" id="donate" ${address ? "" : "disabled"}>
      ${esc(tr("donate"))}</button>
  </div>`;
}

function startDonation(cfg) {
  const address = donationAddressFor(tab);
  if (!address) return; // gated until multisig addresses are published
  // A donation is just an ordinary send the user chooses, reviews and
  // signs themselves — prefill the recipient, leave the amount to them.
  view = "send";
  renderDashboard();
  const to = document.getElementById("to");
  if (to) to.value = address;
  const msg = document.getElementById("send-msg");
  if (msg) msg.innerHTML = `<div class="ok">${esc(tr("donateThanks"))}</div>`;
}

/* ---------------- Send flow (review → confirm → sign locally) ---------------- */

async function reviewSend(cfg) {
  const msg = document.getElementById("send-msg");
  const to = document.getElementById("to").value.trim();
  const amount = document.getElementById("amount").value.trim();
  msg.innerHTML = `<p>${esc(tr("checking"))}</p>`;
  try {
    if (selectedToken && tab === "evm") {
      const wallet = walletFromMnemonic(mnemonic, sendFromIndex.evm);
      const prepared = await prepareErc20Send(cfg.network, wallet, selectedToken, to, amount);
      pendingSend = {
        cfg, kind: "erc20", prepared,
        from: wallet.address, to, amountLabel: `${amount} ${selectedToken.symbol}`,
        feeLabel: `≈ ${ethers.formatEther(prepared.gasCost)} ${cfg.network.symbol} (estimated gas; wallet fee: zero)`,
        execute: async () => (await sendPreparedErc20(prepared)).hash,
      };
    } else if (selectedToken && tab === "sol") {
      const keypair = solKeypairFromMnemonic(mnemonic, sendFromIndex.sol);
      const prepared = await prepareSplSend(solNetwork, keypair, selectedToken, to, amount);
      pendingSend = {
        cfg, kind: "spl", prepared,
        from: keypair.publicKey.toBase58(), to,
        amountLabel: `${amount} ${selectedToken.symbol}`,
        feeLabel: prepared.needsAta
          ? "≈ 0.000005 SOL + ~0.00204 SOL recipient token-account rent (wallet fee: zero)"
          : "≈ 0.000005 SOL (network fee; wallet fee: zero)",
        execute: async () => (await sendPreparedSpl(keypair, selectedToken, prepared)).signature,
      };
    } else if (tab === "evm") {
      const wallet = walletFromMnemonic(mnemonic, sendFromIndex.evm);
      const prepared = await prepareSend(cfg.network, wallet, to, amount);
      pendingSend = {
        cfg, kind: "evm", prepared,
        from: wallet.address, to, amountLabel: `${amount} ${cfg.network.symbol}`,
        feeLabel: `≈ ${ethers.formatEther(prepared.gasCost)} ${cfg.network.symbol} (estimated gas)`,
        execute: async () => (await sendPrepared(prepared)).hash,
      };
    } else if (tab === "btc") {
      const accounts = scanIndices(rotation, cfg.key)
        .map((i) => btcAccountFromMnemonic(mnemonic, btcNetwork, i));
      const changeAccount = btcAccountFromMnemonic(mnemonic, btcNetwork, currentIndex(rotation, cfg.key));
      const prepared = await prepareBtcSend(btcNetwork, accounts, to, amount, changeAccount);
      pendingSend = {
        cfg, kind: "btc", prepared,
        from: prepared.fromAddresses.join(", "), to,
        amountLabel: `${amount} ${btcNetwork.symbol}`,
        feeLabel: `${prepared.feeSats.toString()} satoshis (${prepared.feeRate} sat/vB)`,
        privacyWarn: prepared.fromAddresses.length > 1
          ? `This spend combines coins from ${prepared.fromAddresses.length} of your addresses, which links them on-chain and reduces the privacy benefit of rotation.`
          : "",
        execute: async () => (await broadcastBtc(btcNetwork, changeAccount, prepared)).txid,
      };
    } else {
      const keypair = solKeypairFromMnemonic(mnemonic, sendFromIndex.sol);
      const prepared = await prepareSolSend(solNetwork, keypair, to, amount);
      pendingSend = {
        cfg, kind: "sol", prepared,
        from: keypair.publicKey.toBase58(), to,
        amountLabel: `${amount} SOL`, feeLabel: "≈ 0.000005 SOL (network fee)",
        execute: async () => (await sendSol(keypair, prepared)).signature,
      };
    }
    renderConfirm();
  } catch (e) {
    msg.innerHTML = `<div class="error">${esc(e.message)}</div>`;
  }
}

function renderConfirm(error = "") {
  const p = pendingSend;
  const cfg = p.cfg;
  app.innerHTML = `${header()}
  <div class="card auth">
    <h2>${esc(tr("confirmTitle"))}</h2>
    <div class="warn"><strong><span class="dot dot-danger" aria-hidden="true"></span> ${esc(tr("confirmMainnet"))}</strong></div>
    ${p.privacyWarn ? `<div class="warn">${esc(p.privacyWarn)}</div>` : ""}
    <table>
      <tr><th>${esc(tr("network"))}</th><td>${esc(cfg.network.name)}</td></tr>
      <tr><th>From</th><td class="mono">${esc(p.from)}</td></tr>
      <tr><th>To</th><td class="mono">${esc(p.to)}</td></tr>
      <tr><th>Amount</th><td><strong>${esc(p.amountLabel)}</strong></td></tr>
      <tr><th>${esc(tr("networkFee"))}</th><td>${esc(p.feeLabel)}</td></tr>
    </table>
    <p>${esc(tr("signingNote"))}</p>
    <button class="primary" id="confirm">${esc(tr("signSend"))}</button>
    <button class="ghost" id="cancel">${esc(tr("cancel"))}</button>
    ${errorBox(error)}
  </div>`;
  rerender = () => renderConfirm(error);
  wireLanguage(() => renderConfirm(error));
  document.getElementById("cancel").onclick = () => { pendingSend = null; view = "send"; renderDashboard(); };
  document.getElementById("confirm").onclick = async (e) => {
    e.target.disabled = true;
    e.target.textContent = tr("sending");
    try {
      const hash = await p.execute();
      if (!mnemonic) return; // auto-locked while sending; stay on password screen
      pendingSend = null;
      view = "send";
      renderDashboard(
        `${esc(tr("sent"))} <a target="_blank" rel="noopener" href="${explorerTxUrl(cfg, hash)}">${esc(hash)}</a>`
      );
    } catch (err) {
      renderConfirm(err.message);
    }
  };
}

renderWelcome();

// PWA: register the app-shell service worker on the hosted web version only
// (not in the extension, Capacitor or Electron file:// contexts).
if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
