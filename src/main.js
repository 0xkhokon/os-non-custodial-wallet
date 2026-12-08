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
import { installAutoLock } from "./autolock.js";
import { LANGUAGES, t, loadLanguage, saveLanguage, isRtlLanguage } from "./i18n.js";

const app = document.getElementById("app");

// In-memory only. Cleared by auto-lock whenever the user leaves the
// wallet (page close/reload, navigation away, tab/app backgrounded).
// Never persisted in plain text. There is no manual lock/remove button.
let mnemonic = null;
let rotation = loadRotation();
let tab = "evm";
let evmNetwork = NETWORKS[0];       // Sepolia testnet by default
let btcNetwork = BTC_NETWORKS[0];   // Bitcoin testnet by default
let solNetwork = SOL_NETWORKS[0];   // Solana devnet by default
let sendFromIndex = { evm: 0, sol: 0 };
let pendingSend = null;
let view = "receive"; // "receive" | "send" | "addresses" | "foundation"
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
  view = "receive";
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
  rerender = () => renderWelcome();
  renderWelcome();
}
installAutoLock({ onLock: lockWallet });

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => (
  { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
));

const LOGO_SVG = `<svg viewBox="0 0 512 512" aria-hidden="true"><rect width="512" height="512" rx="112" fill="#002d2a"/><path d="M316.1 425.8C308.3 423.3 302.4 416 300.8 406.7C299.7 400.9 299.9 391.1 301.1 382.9C302.7 371.5 304.2 367.6 310.9 357.3C322.9 338.9 330.5 322.1 333.1 308.4C334.5 301 333.6 294.4 330 286.5C323.4 271.9 314.4 255.9 310.6 252C304.8 246 298.2 244.7 282.4 246.5C278.7 246.9 269.6 248 262.2 248.8C249.3 250.3 248.6 250.4 247.3 251.6C244.7 254.3 246.3 260.8 250.9 265.9C257 272.8 268.1 276.5 282.7 276.5C287.4 276.5 287.8 276.4 291 274.7C294.7 272.7 296.5 272.5 297.5 273.7C298.7 275.1 297.6 276.9 294.6 278.6C291.4 280.4 291.3 280.8 292.9 285.8C294.2 290 296.3 293.6 299.5 297.1C302.1 299.9 302.6 301.3 301.5 302.5C299.8 304.1 296.3 302 293.1 297.5C292.3 296.3 291.4 295.4 291 295.4C290.7 295.4 289.1 296.1 287.7 297C268.6 308.2 257.6 326.4 256.7 347.9C256.5 351.6 256.1 354.8 255.9 355.2C255.1 356.2 253.1 355.9 252.2 354.7C250.5 352.2 251.8 339 254.8 329.7C259.6 314.3 270.9 300.6 285.1 292.8C287.1 291.6 288.8 290.4 288.8 290C288.8 289.6 288.3 287.5 287.7 285.5L286.5 281.7L281.1 281.5C278.1 281.4 275.5 281.4 275.2 281.5C274.9 281.6 274.3 282.5 273.8 283.7C270.7 290.3 261 295.1 253.7 293.4C252.2 293.1 249.6 292.1 247.9 291.3C246.3 290.5 245 289.8 244.9 289.8C244.9 289.8 244.2 290.8 243.5 292C241.7 295.2 237.5 298.8 234.1 300.1C229.9 301.8 224 301.7 220.2 300.1L217.5 298.8L216.5 300.1C212.4 305.4 208.8 307.3 203.1 307.6C195.3 308 192.1 306 187.7 297.8C184.9 292.7 180.2 281.2 177.9 274.1C177.1 271.5 176.2 269.5 176 269.7C175.2 270.1 175.9 295 176.9 302.8C178.7 317.5 181.9 330.7 186.6 342.1C190.6 351.8 193.7 357.4 201 367.6C204.7 373 208 379.9 209.4 385.2C210 387.4 210.7 392.2 211 396C211.5 401.7 211.5 403.4 210.8 408C209.4 416.8 206.7 421.1 201.1 423.9C198.3 425.3 197.5 425.5 193 425.5C183.7 425.5 173.7 422.7 165.1 417.9C143.4 405.7 123.4 388 108.3 367.6C88.9 341.5 77.9 314 73.2 280.1C71.5 268.1 71.5 248.4 73.2 236.1C77.9 201 90.7 171 112.4 143.9C139.8 109.9 178.4 86.5 220.9 78.1C242.4 73.9 266.2 73.7 288.5 77.6C333.6 85.4 376.3 111.8 404 148.7C426.8 179.3 438.9 213.3 440.6 251.9C441.5 273.5 437.2 300 429.3 321.2C416.1 356.8 393.9 385.6 362.4 408.2C352.1 415.6 335.8 424.1 329 425.7C325.2 426.7 318.9 426.7 316.1 425.8ZM330.6 420.1C341.6 416.4 358.6 405.9 372.2 394.6C382.8 385.8 396.2 370.9 404.5 358.9C415.6 342.6 424.9 322.1 430.1 302.5C437.5 274.1 437.5 242.1 430.3 214.5C420.7 178.5 401.3 147.1 373.8 123.4C333.2 88.6 280.8 73.4 228.9 81.6C197.2 86.6 169.1 99.2 143.4 119.8C135.6 126.1 124.3 137.2 118.6 144C93.6 174.4 79.6 209.6 77.2 247.6C74.7 288.1 87.2 330.5 111.1 362.8C124.7 381.2 138.9 394.8 157.7 407.4C171.6 416.7 183 420.8 194.1 420.3C197.6 420.1 198.3 419.9 200 418.5C203.6 415.6 204.8 413.2 205.9 406.3C206.5 402.4 205.8 393.5 204.5 387.3C203.3 382.2 199.4 374.4 194.6 367.6C182 350 174.6 328.6 171.4 301.3C170.6 293.6 170.5 266.4 171.4 260.1C172.9 249.1 175.6 242.4 179.6 239.2C183.9 235.8 190.6 233.8 196.1 234.1L198.9 234.2L199.5 231.1C201.3 222.4 207.9 216.3 216.7 215C220 214.6 225.6 215.1 227.4 216.1C228.9 216.9 229.3 216.7 229.8 214.8C231.2 209.9 235.1 205.7 240.6 203.1C243.8 201.6 244.3 201.5 249.9 201.5C255.3 201.5 256 201.6 258.9 202.9C260.7 203.7 262.5 204.8 263 205.4C265.3 207.9 265.2 208.4 265.2 170.9C265.2 133.2 265.3 132.4 267.8 125.8C269.2 121.9 273.1 117.7 276.6 116.2C284.5 112.8 293.8 117 296.6 125.4C297.5 128.3 298.3 132 299 137.7C299.9 144.9 302 169.6 302.6 179.5C303.9 202.6 304.7 217.8 305.2 228.9C305.5 235.5 305.8 241.3 306 241.8C306.1 242.2 307.3 243.2 308.6 244C313.5 246.9 317.1 251.4 323.7 262.9C327.3 269.1 335.1 285.4 336.7 290C338.1 293.9 338.2 294.7 338.2 302.1C338.2 308.9 338 310.6 337 314.1C332.6 329.4 327.4 340.5 316.5 357.8C309.4 369.3 308.6 371 306.9 378.2C305.8 382.7 305.5 385.5 305.3 393.3C305 403.2 305.3 405.6 307.2 410.7C309 415.6 314 420.2 318.6 421.4C321.2 422.1 326.6 421.5 330.6 420.1ZM207.8 301.3C209.5 300.5 211.7 298.2 212.6 296.3C213.3 295 213.2 294.4 211.2 288.1C206.6 274 203.4 262.1 201 249.9C200.2 246.1 199.4 242.1 199.2 241.2L198.9 239.4L195.6 239.2C188.8 238.9 182 242.4 179.6 247.6C178.4 250.3 178.4 256.1 179.7 261.1C183.9 277.9 193.1 299.7 196.7 301.6C199.5 303.1 204.7 303 207.8 301.3ZM231.5 295.7C234.4 294.7 237.8 291.8 239.1 289.3C240.8 285.9 240.9 284.2 239.2 280C235.8 271.2 233.5 262.2 230.9 246.8C230.4 244.1 229.3 233.7 228.6 225.9C228.4 223.9 228 222 227.6 221.7C226.3 220.6 220.6 219.6 217.9 219.9C210.1 220.9 205.1 226.2 204.4 234C203.8 241.4 207.8 259.9 215.1 283.4C217.4 290.8 217.8 291.8 219.6 293.4C222.9 296.4 227.1 297.2 231.5 295.7ZM262.9 287.4C265.3 286.2 269.5 281.9 269.2 281C269.1 280.7 267.2 280 264.9 279.5C258.3 277.9 252.9 275 248.3 270.4C244 266.1 242 262.5 241 257.5C240.4 253.9 241 251.3 243 248.8C245.2 246.2 247 245.7 257.2 244.4C262.5 243.8 266.9 243.2 267.1 243C267.4 242.7 266.5 233.1 265.4 224.6C264.1 214.1 262.2 210.4 256.8 207.6C251.2 204.8 243.6 205.9 238.5 210.4C234.1 214.2 233.1 218.7 234 229.4C235.4 246.9 239.1 264.8 243.8 277.4C246.1 283.6 247.7 285.6 251.6 287.6C253.8 288.6 254.8 288.8 257.5 288.6C259.5 288.5 261.7 288 262.9 287.4ZM281.9 241.6C283.8 241.3 288.9 241 293.1 240.9L300.8 240.7L300.7 237.2C300.6 235.3 300.3 229.5 300 224.3C299.7 219 299 205.9 298.5 195.1C296.9 164.7 294.8 140.2 293.1 131.8C292.1 127.3 290.2 123.2 288.3 121.9C282.9 118.1 276.2 120.2 272.9 126.7C269.8 132.9 269.8 132.9 269.9 180.1C270.1 221.3 270.1 223.3 271.3 232.2C271.9 237.3 272.5 241.7 272.7 242.1C272.9 242.8 274.5 242.7 281.9 241.6Z" fill="#e6c584" fill-rule="evenodd"/></svg>`;
const CHAIN_MARK = {
  evm: `<svg class="chainmark" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 L19 12 L12 16 L5 12 Z" fill="currentColor" opacity=".85"/><path d="M12 18 L19 13.5 L12 22 L5 13.5 Z" fill="currentColor"/></svg>`,
  btc: `<svg class="chainmark" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#f7931a"/><text x="12" y="16.5" text-anchor="middle" font-size="13" font-weight="700" fill="#fff" font-family="system-ui,sans-serif">\u20bf</text></svg>`,
  sol: `<svg class="chainmark" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h13l-3 3.4H3Z" fill="#9945ff"/><path d="M3 10.3h13l-3 3.4H0Z" fill="#19b5a6" transform="translate(3 0)"/><path d="M6 15.6h13l-3 3.4H3Z" fill="#14f195"/></svg>`,
};
function header() {
  return `
  <div class="langrow">
    <label for="lang">${esc(tr("language"))}</label>
    <select id="lang">
      ${LANGUAGES.map((l) => `<option value="${l.code}" ${l.code === lang ? "selected" : ""}>${esc(l.name)}</option>`).join("")}
    </select>
  </div>
  <div class="brand">
    <div class="mark">${LOGO_SVG}</div>
    <h1>Open Source Non-custodial Wallet</h1>
    <p><span class="short">OS Non-custodial Wallet</span> · ${esc(tr("tagline"))}</p>
  </div>
  <div class="warn"><strong>${esc(tr("unauditedTitle"))}</strong>
  ${esc(tr("unauditedBody"))}</div>`;
}
// Re-render hook: each screen registers how to redraw itself in a new
// language without side effects (in particular, no fresh receive address).
let rerender = () => renderWelcome();
function wireLanguage() {
  const sel = document.getElementById("lang");
  if (sel) sel.onchange = (e) => {
    lang = saveLanguage(e.target.value);
    applyLanguage();
    rerender();
  };
}

function errorBox(msg) {
  return msg ? `<div class="error">${esc(msg)}</div>` : "";
}

/* ---------------- Welcome / create / import / unlock ---------------- */

function renderWelcome(error = "") {
  const exists = hasVault();
  app.innerHTML = `${header()}
  <div class="card">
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
  wireLanguage();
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
  <div class="card">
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
  wireLanguage();
  const save = document.getElementById("save");
  document.getElementById("written").onchange = (e) => { save.disabled = !e.target.checked; };
  save.onclick = async () => {
    try { await saveWithPassword(phrase); } catch (e) { renderCreate(phrase, e.message); }
  };
  document.getElementById("back").onclick = () => renderWelcome();
}

function renderImport(error = "") {
  app.innerHTML = `${header()}
  <div class="card">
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
  wireLanguage();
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

function chainConfig() {
  if (tab === "evm") {
    return {
      key: "evm", networks: NETWORKS, network: evmNetwork,
      setNetwork: (n) => { evmNetwork = n; },
      addressAt: (i) => walletFromMnemonic(mnemonic, i).address,
      pathAt: (i) => `m/44'/60'/0'/0/${i}`,
    };
  }
  if (tab === "btc") {
    return {
      key: btcNetwork.id, networks: BTC_NETWORKS, network: btcNetwork,
      setNetwork: (n) => { btcNetwork = n; },
      addressAt: (i) => btcAccountFromMnemonic(mnemonic, btcNetwork, i).address,
      pathAt: (i) => `m/84'/${btcNetwork.coinType}'/0'/0/${i}`,
    };
  }
  return {
    key: "sol", networks: SOL_NETWORKS, network: solNetwork,
    setNetwork: (n) => { solNetwork = n; },
    addressAt: (i) => solKeypairFromMnemonic(mnemonic, i).publicKey.toBase58(),
    pathAt: (i) => `m/44'/501'/${i}'/0'`,
  };
}

async function balanceAt(cfg, index) {
  const address = cfg.addressAt(index);
  if (tab === "evm") {
    const b = await getBalance(cfg.network, address);
    return { formatted: Number(b.formatted).toFixed(6), symbol: cfg.network.symbol };
  }
  if (tab === "sol") {
    const b = await solBalance(cfg.network, address);
    return { formatted: b.formatted, symbol: "SOL" };
  }
  throw new Error("BTC balances are scanned separately.");
}

function renderDashboard(message = "", isError = false) {
  const cfg = chainConfig();
  const cur = currentIndex(rotation, cfg.key);
  const curAddress = cfg.addressAt(cur);
  const mainnetWarn = !cfg.network.testnet
    ? `<div class="warn"><strong><span class="dot dot-danger" aria-hidden="true"></span> ${esc(tr("mainnetWarn", { network: cfg.network.name }))}</strong></div>`
    : "";

  app.innerHTML = `${header()}
  <div class="tabs" role="tablist">
    ${[["evm", "EVM"], ["btc", "Bitcoin"], ["sol", "Solana"]].map(([id, label]) =>
      `<button data-tab="${id}" class="${tab === id ? "active" : ""}">${CHAIN_MARK[id]}${label}</button>`).join("")}
  </div>
  <div class="tabs" role="tablist">
    ${[["receive", tr("receive")], ["send", tr("send")], ["addresses", tr("addresses")], ["foundation", tr("foundation")]].map(([id, label]) =>
      `<button data-view="${id}" class="${view === id ? "active" : ""}">${esc(label)}</button>`).join("")}
  </div>
  <div class="card">
    <label for="network"><span class="dot ${cfg.network.testnet ? "dot-test" : "dot-live"}" aria-hidden="true"></span>${esc(tr("network"))} — ${esc(cfg.network.name)}</label>
    <select id="network">
      ${cfg.networks.map((n) =>
        `<option value="${n.id}" ${n.id === cfg.network.id ? "selected" : ""}>${esc(n.name)}${n.testnet ? ` (${esc(tr("testnet"))})` : ""}</option>`).join("")}
    </select>
    ${mainnetWarn}
    ${view === "receive" ? `
    <h3>${esc(tr("receive"))}</h3>
    <p>${esc(tr("receiveNote"))}</p>` : ""}
    ${view === "receive" ? `
    <img class="qr" id="qr" alt="QR code for your receiving address" />
    <div class="addr">${esc(curAddress)}</div>
    <div class="row">
      <button class="small" id="copy">${esc(tr("copyAddress"))}</button>
      <span class="spacer"></span>
      <a target="_blank" rel="noopener" href="${explorerAddressUrl(cfg, curAddress)}">${esc(tr("explorer"))}</a>
    </div>` : ""}
    <div id="balance-area"><p>${esc(tr("loadingBalances"))}</p></div>
    ${view === "addresses" ? `<div id="history-area"></div>` : ""}
    ${message ? `<div class="${isError ? "error" : "ok"}">${message}</div>` : ""}
  </div>
  ${view === "foundation" ? foundationCard(cfg) : ""}
  ${view === "send" ? `<div class="card">
    <h2>${esc(tr("sendTitle", { symbol: cfg.network.symbol }))}</h2>
    ${tab !== "btc" ? `
    <label for="from">${esc(tr("fromAddress"))}</label>
    <select id="from">
      ${shownIndices(rotation, cfg.key).map((i) =>
        `<option value="${i}" ${sendFromIndex[tab] === i ? "selected" : ""}>#${i} — ${esc(short(cfg.addressAt(i)))}</option>`).join("")}
    </select>
    <p>${esc(tr("freshNote"))}</p>` :
    `<p>${esc(tr("btcSendNote"))}</p>`}
    <label for="to">${esc(tr("recipient"))}</label>
    <input id="to" autocomplete="off" spellcheck="false" placeholder="Recipient ${tab === "evm" ? "0x…" : tab === "btc" ? (btcNetwork.testnet ? "tb1…" : "bc1…") : "Solana address"}" />
    <label for="amount">${esc(tr("amount", { symbol: cfg.network.symbol }))}</label>
    <input id="amount" inputmode="decimal" placeholder="0.01" />
    <button class="primary" id="review">${esc(tr("review"))}</button>
    <div id="send-msg"></div>
  </div>` : ""}
  <p class="footer">${esc(tr("privacyFooter"))} Derivation: ${esc(cfg.pathAt(cur))}</p>`;

  rerender = () => renderDashboard(message, isError);
  wireLanguage();
  const donateBtn = document.getElementById("donate");
  if (donateBtn) donateBtn.onclick = () => startDonation(cfg);
  QRCode.toDataURL(curAddress, { width: 380, margin: 1 })
    .then((url) => { const img = document.getElementById("qr"); if (img) img.src = url; })
    .catch(() => {});

  document.querySelectorAll("[data-tab]").forEach((b) => {
    b.onclick = () => {
      tab = b.dataset.tab; pendingSend = null;
      if (view === "receive") openReceive(); // switching chain back to Receive = fresh address
      renderDashboard();
    };
  });
  document.querySelectorAll("[data-view]").forEach((b) => {
    b.onclick = () => {
      view = b.dataset.view;
      if (view === "receive") openReceive(); // every Receive click = fresh address
      renderDashboard();
    };
  });
  document.getElementById("network").onchange = (e) => {
    const prevKey = currentChainKey();
    cfg.setNetwork(cfg.networks.find((n) => n.id === e.target.value));
    // BTC testnet/mainnet are different address families: opening Receive on
    // the other one counts as a Receive open. EVM/Solana network switches
    // share the same addresses, so they must not burn a new index.
    if (view === "receive" && currentChainKey() !== prevKey) openReceive();
    renderDashboard();
  };
  const copyBtn = document.getElementById("copy"); if (copyBtn) copyBtn.onclick = async (e) => {
    await navigator.clipboard.writeText(curAddress);
    e.target.textContent = tr("copied");
    setTimeout(() => { e.target.textContent = tr("copyAddress"); }, 1500);
  };
  const fromSel = document.getElementById("from");
  if (fromSel) fromSel.onchange = (e) => { sendFromIndex[tab] = Number(e.target.value); };
  const reviewBtn = document.getElementById("review"); if (reviewBtn) reviewBtn.onclick = () => reviewSend(cfg);
  loadBalances(cfg);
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
    let rows, totalLabel;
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
      totalLabel = `${scan.totalFormatted} ${btcNetwork.symbol}`;
    } else {
      rows = await Promise.all(shown.map(async (i) => {
        try {
          const b = await balanceAt(cfg, i);
          return { index: i, address: cfg.addressAt(i), balance: `${b.formatted} ${b.symbol}`, value: Number(b.formatted) };
        } catch {
          return { index: i, address: cfg.addressAt(i), balance: "—", value: 0 };
        }
      }));
      const total = rows.reduce((s, r) => s + r.value, 0);
      totalLabel = `${total.toFixed(6)} ${cfg.network.symbol}`;
    }
    if (!document.getElementById("balance-area")) return;
    area.innerHTML = `
      <div class="balance">${esc(totalLabel.split(" ")[0])} <small>${esc(cfg.network.symbol)} ${esc(tr("total"))} · ${esc(cfg.network.name)}</small></div>
      <button class="small" id="refresh">${esc(tr("refresh"))}</button>`;
    if (history) history.innerHTML = `
      <h3>${esc(tr("yourAddresses"))}</h3>
      <table><tr><th>#</th><th>${esc(tr("addresses"))}</th><th>${esc(tr("balance"))}</th><th></th></tr>
      ${rows.map((r) => `<tr>
        <td>${r.index}</td>
        <td class="mono">${esc(r.address)}</td>
        <td>${esc(r.balance)}</td>
        <td>${r.index === cur ? `<span class="badge">${esc(tr("receiving"))}</span>` : `<span class="badge old">${esc(tr("previous"))}</span>`}</td>
      </tr>`).join("")}
      </table>
      ${tab === "btc" ? `<p>Scanned ${GAP_LIMIT} addresses beyond the latest shown (gap limit), so funds sent to any earlier address are included.</p>` : ""}`;
    document.getElementById("refresh").onclick = () => renderDashboard();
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
  return `<div class="card">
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
    if (tab === "evm") {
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
  <div class="card">
    <h2>${esc(tr("confirmTitle"))}</h2>
    ${!cfg.network.testnet ? `<div class="warn"><strong><span class="dot dot-danger" aria-hidden="true"></span> ${esc(tr("confirmMainnet"))}</strong></div>` : ""}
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
  wireLanguage();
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
