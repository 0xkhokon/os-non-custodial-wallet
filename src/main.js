// OS Non-custodial Wallet — clean rebuild UI.
//
// One simple state machine, no framework: render() draws the current
// screen, event delegation handles clicks, async loaders fill in
// balances/prices/chart after paint. Crypto core lives in wallet.js /
// chains.js / tokens.js / vault.js; market data in market.js.
// Mainnet only, zero wallet fee, seed never leaves this device.

import { Buffer } from "buffer";
globalThis.Buffer = globalThis.Buffer ?? Buffer;
import QRCode from "qrcode";
import { ethers } from "ethers";
import "./style.css";

import {
  NETWORKS, createMnemonic, isValidMnemonic, walletFromMnemonic,
  getBalance, prepareSend, sendPrepared,
} from "./wallet.js";
import {
  BTC_NETWORKS, btcAccountFromMnemonic, btcScanBalances, prepareBtcSend,
  broadcastBtc, SOL_NETWORKS, solKeypairFromMnemonic, solBalance,
  prepareSolSend, sendSol,
} from "./chains.js";
import {
  tokensForNetwork, erc20Balance, fetchErc20Metadata, prepareErc20Send,
  sendPreparedErc20, splBalance, fetchSplMetadata, prepareSplSend,
  sendPreparedSpl, saveCustomToken,
} from "./tokens.js";
import { encryptVault, decryptVault, saveVault, loadVault, hasVault } from "./vault.js";
import {
  loadRotation, saveRotation, openReceiveIndex, shownIndices, currentIndex,
} from "./rotation.js";
import { installAutoLock, installIdleAutoLock } from "./autolock.js";
import { LANGUAGES, isRtlLanguage, loadLanguage, saveLanguage, t } from "./i18n.js";
import {
  TRADE_PAIRS, TIMEFRAMES, timeframeLabel,
  indicators, analyzeChart, formatUsd, tickDirection, connectPriceStream,
} from "./market.js";
import { marketApi } from "./market-api.js"; // our own Market API layer
import {
  AGENT_COINS, STRATEGIES, loadAgentSettings, saveAgentSettings,
  fetchPrices, analyze, loadPaper, savePaper, applyPaperTrade,
} from "./agent.js";
import {
  QUICK_ACTIONS, parseIntent, tokenAnalysis, marketMood,
  findOpportunities, portfolioSummary, buildTradeProposal,
} from "./aiwallet.js";
import { loadAvatar, saveAvatar, removeAvatar, avatarDataUrlFromFile } from "./avatar.js";
import {
  ACCENTS, WATCHLIST_COINS, loadCustom, saveCustom, exportSettings,
  importSettings, riskCap, defaultCustom,
} from "./customize.js";
import {
  AUTO_LOCK_CHOICES, passwordStrength, loadSecuritySettings,
  saveSecuritySettings, recipientWarnings, isLargeSend, securityScore,
  lockoutRemainingMs, recordFailedAttempt, clearAttempts,
} from "./security.js";
import { donationAddressFor, isDonationAddressConfigured } from "./foundation.js";

/* ---------------- state ---------------- */

const app = document.getElementById("app");
let lang = loadLanguage();
let custom = loadCustom();
let agentSettings = loadAgentSettings();
let security = loadSecuritySettings();
let mnemonic = null;              // decrypted seed, memory only
let view = "welcome";             // welcome|create|import|unlock|home|trade|agent|search|settings|receive|send|confirm|addresses
let prevView = "home";
let error = "";
let notice = "";
let hideBalance = false;
let prices = {};                  // { BTC:{usd,change24h}, ... }
let balances = {};                // assetId -> { amount:Number, text }
let balancesLoading = false;
let evmNetworkId = "ethereum";
let sheet = null;                 // "receive-network" | "send-asset" | null
let receiveSel = null;            // { chain, network, symbol, address, index }
let sendSel = null;               // asset option chosen for sending
let sendAmount = "";
let sendRecipient = "";
let prepared = null;              // prepared tx awaiting confirmation
let settingsSeedShown = false;
let settingsSeed = "";
let passwordScore = null;
let idleStop = null;
let priceTimer = null;      // REST fallback ticker (1s) when stream is down
let priceStreamStop = null; // WebSocket live price stream
let priceTickBusy = false;

const trade = {
  pair: "BTCUSDT", tf: "15m", status: "idle", // idle|loading|ready|error
  candles: [], ticker: null, source: "", error: "", hover: -1,
  amountUsd: "100", timer: null, seq: 0,
};
const chat = { messages: [], busy: false };
let proposals = [];

const tr = (key, vars) => t(lang, key, vars);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g,
  (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const shortAddr = (a) => (a && a.length > 14 ? `${a.slice(0, 8)}…${a.slice(-6)}` : a || "");
const evmNetwork = () => NETWORKS.find((n) => n.id === evmNetworkId) || NETWORKS[0];
const btcNetwork = () => BTC_NETWORKS[0];
const solNetwork = () => SOL_NETWORKS[0];

/* Logo: gold line hand, raised index finger, open ring, deep green.
   Symbol only, no text. Clicking it opens Settings everywhere. */
const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="OS Non-custodial Wallet"><rect width="512" height="512" fill="#002d2a"/><path d="M316.1 425.8C308.3 423.3 302.4 416 300.8 406.7C299.7 400.9 299.9 391.1 301.1 382.9C302.7 371.5 304.2 367.6 310.9 357.3C322.9 338.9 330.5 322.1 333.1 308.4C334.5 301 333.6 294.4 330 286.5C323.4 271.9 314.4 255.9 310.6 252C304.8 246 298.2 244.7 282.4 246.5C278.7 246.9 269.6 248 262.2 248.8C249.3 250.3 248.6 250.4 247.3 251.6C244.7 254.3 246.3 260.8 250.9 265.9C257 272.8 268.1 276.5 282.7 276.5C287.4 276.5 287.8 276.4 291 274.7C294.7 272.7 296.5 272.5 297.5 273.7C298.7 275.1 297.6 276.9 294.6 278.6C291.4 280.4 291.3 280.8 292.9 285.8C294.2 290 296.3 293.6 299.5 297.1C302.1 299.9 302.6 301.3 301.5 302.5C299.8 304.1 296.3 302 293.1 297.5C292.3 296.3 291.4 295.4 291 295.4C290.7 295.4 289.1 296.1 287.7 297C268.6 308.2 257.6 326.4 256.7 347.9C256.5 351.6 256.1 354.8 255.9 355.2C255.1 356.2 253.1 355.9 252.2 354.7C250.5 352.2 251.8 339 254.8 329.7C259.6 314.3 270.9 300.6 285.1 292.8C287.1 291.6 288.8 290.4 288.8 290C288.8 289.6 288.3 287.5 287.7 285.5L286.5 281.7L281.1 281.5C278.1 281.4 275.5 281.4 275.2 281.5C274.9 281.6 274.3 282.5 273.8 283.7C270.7 290.3 261 295.1 253.7 293.4C252.2 293.1 249.6 292.1 247.9 291.3C246.3 290.5 245 289.8 244.9 289.8C244.9 289.8 244.2 290.8 243.5 292C241.7 295.2 237.5 298.8 234.1 300.1C229.9 301.8 224 301.7 220.2 300.1L217.5 298.8L216.5 300.1C212.4 305.4 208.8 307.3 203.1 307.6C195.3 308 192.1 306 187.7 297.8C184.9 292.7 180.2 281.2 177.9 274.1C177.1 271.5 176.2 269.5 176 269.7C175.2 270.1 175.9 295 176.9 302.8C178.7 317.5 181.9 330.7 186.6 342.1C190.6 351.8 193.7 357.4 201 367.6C204.7 373 208 379.9 209.4 385.2C210 387.4 210.7 392.2 211 396C211.5 401.7 211.5 403.4 210.8 408C209.4 416.8 206.7 421.1 201.1 423.9C198.3 425.3 197.5 425.5 193 425.5C183.7 425.5 173.7 422.7 165.1 417.9C143.4 405.7 123.4 388 108.3 367.6C88.9 341.5 77.9 314 73.2 280.1C71.5 268.1 71.5 248.4 73.2 236.1C77.9 201 90.7 171 112.4 143.9C139.8 109.9 178.4 86.5 220.9 78.1C242.4 73.9 266.2 73.7 288.5 77.6C333.6 85.4 376.3 111.8 404 148.7C426.8 179.3 438.9 213.3 440.6 251.9C441.5 273.5 437.2 300 429.3 321.2C416.1 356.8 393.9 385.6 362.4 408.2C352.1 415.6 335.8 424.1 329 425.7C325.2 426.7 318.9 426.7 316.1 425.8ZM330.6 420.1C341.6 416.4 358.6 405.9 372.2 394.6C382.8 385.8 396.2 370.9 404.5 358.9C415.6 342.6 424.9 322.1 430.1 302.5C437.5 274.1 437.5 242.1 430.3 214.5C420.7 178.5 401.3 147.1 373.8 123.4C333.2 88.6 280.8 73.4 228.9 81.6C197.2 86.6 169.1 99.2 143.4 119.8C135.6 126.1 124.3 137.2 118.6 144C93.6 174.4 79.6 209.6 77.2 247.6C74.7 288.1 87.2 330.5 111.1 362.8C124.7 381.2 138.9 394.8 157.7 407.4C171.6 416.7 183 420.8 194.1 420.3C197.6 420.1 198.3 419.9 200 418.5C203.6 415.6 204.8 413.2 205.9 406.3C206.5 402.4 205.8 393.5 204.5 387.3C203.3 382.2 199.4 374.4 194.6 367.6C182 350 174.6 328.6 171.4 301.3C170.6 293.6 170.5 266.4 171.4 260.1C172.9 249.1 175.6 242.4 179.6 239.2C183.9 235.8 190.6 233.8 196.1 234.1L198.9 234.2L199.5 231.1C201.3 222.4 207.9 216.3 216.7 215C220 214.6 225.6 215.1 227.4 216.1C228.9 216.9 229.3 216.7 229.8 214.8C231.2 209.9 235.1 205.7 240.6 203.1C243.8 201.6 244.3 201.5 249.9 201.5C255.3 201.5 256 201.6 258.9 202.9C260.7 203.7 262.5 204.8 263 205.4C265.3 207.9 265.2 208.4 265.2 170.9C265.2 133.2 265.3 132.4 267.8 125.8C269.2 121.9 273.1 117.7 276.6 116.2C284.5 112.8 293.8 117 296.6 125.4C297.5 128.3 298.3 132 299 137.7C299.9 144.9 302 169.6 302.6 179.5C303.9 202.6 304.7 217.8 305.2 228.9C305.5 235.5 305.8 241.3 306 241.8C306.1 242.2 307.3 243.2 308.6 244C313.5 246.9 317.1 251.4 323.7 262.9C327.3 269.1 335.1 285.4 336.7 290C338.1 293.9 338.2 294.7 338.2 302.1C338.2 308.9 338 310.6 337 314.1C332.6 329.4 327.4 340.5 316.5 357.8C309.4 369.3 308.6 371 306.9 378.2C305.8 382.7 305.5 385.5 305.3 393.3C305 403.2 305.3 405.6 307.2 410.7C309 415.6 314 420.2 318.6 421.4C321.2 422.1 326.6 421.5 330.6 420.1ZM207.8 301.3C209.5 300.5 211.7 298.2 212.6 296.3C213.3 295 213.2 294.4 211.2 288.1C206.6 274 203.4 262.1 201 249.9C200.2 246.1 199.4 242.1 199.2 241.2L198.9 239.4L195.6 239.2C188.8 238.9 182 242.4 179.6 247.6C178.4 250.3 178.4 256.1 179.7 261.1C183.9 277.9 193.1 299.7 196.7 301.6C199.5 303.1 204.7 303 207.8 301.3ZM231.5 295.7C234.4 294.7 237.8 291.8 239.1 289.3C240.8 285.9 240.9 284.2 239.2 280C235.8 271.2 233.5 262.2 230.9 246.8C230.4 244.1 229.3 233.7 228.6 225.9C228.4 223.9 228 222 227.6 221.7C226.3 220.6 220.6 219.6 217.9 219.9C210.1 220.9 205.1 226.2 204.4 234C203.8 241.4 207.8 259.9 215.1 283.4C217.4 290.8 217.8 291.8 219.6 293.4C222.9 296.4 227.1 297.2 231.5 295.7ZM262.9 287.4C265.3 286.2 269.5 281.9 269.2 281C269.1 280.7 267.2 280 264.9 279.5C258.3 277.9 252.9 275 248.3 270.4C244 266.1 242 262.5 241 257.5C240.4 253.9 241 251.3 243 248.8C245.2 246.2 247 245.7 257.2 244.4C262.5 243.8 266.9 243.2 267.1 243C267.4 242.7 266.5 233.1 265.4 224.6C264.1 214.1 262.2 210.4 256.8 207.6C251.2 204.8 243.6 205.9 238.5 210.4C234.1 214.2 233.1 218.7 234 229.4C235.4 246.9 239.1 264.8 243.8 277.4C246.1 283.6 247.7 285.6 251.6 287.6C253.8 288.6 254.8 288.8 257.5 288.6C259.5 288.5 261.7 288 262.9 287.4ZM281.9 241.6C283.8 241.3 288.9 241 293.1 240.9L300.8 240.7L300.7 237.2C300.6 235.3 300.3 229.5 300 224.3C299.7 219 299 205.9 298.5 195.1C296.9 164.7 294.8 140.2 293.1 131.8C292.1 127.3 290.2 123.2 288.3 121.9C282.9 118.1 276.2 120.2 272.9 126.7C269.8 132.9 269.8 132.9 269.9 180.1C270.1 221.3 270.1 223.3 271.3 232.2C271.9 237.3 272.5 241.7 272.7 242.1C272.9 242.8 274.5 242.7 281.9 241.6Z" fill="#e6c584" fill-rule="evenodd"/></svg>`;

function logoHtml(size = 44) {
  return `<span class="logo-img" style="width:${size}px;height:${size}px;display:block">${LOGO_SVG}</span>`;
}
function avatarHtml() {
  const photo = loadAvatar();
  return photo
    ? `<img class="avatar" src="${photo}" alt="">`
    : `<span class="avatar" style="display:block;overflow:hidden">${LOGO_SVG}</span>`;
}

/* ---------------- accounts ---------------- */

let rotation = loadRotation();
const evmWallet = (index = 0) => walletFromMnemonic(mnemonic, index);
const btcAccount = (index = 0) => btcAccountFromMnemonic(mnemonic, btcNetwork(), index);
const solKeypair = (index = 0) => solKeypairFromMnemonic(mnemonic, index);
const primaryEvmAddress = () => evmWallet(0).address;

function ownAddresses() {
  if (!mnemonic) return [];
  const out = shownIndices(rotation, "evm").map((i) => evmWallet(i).address);
  out.push(...shownIndices(rotation, "btc-mainnet").map((i) => btcAccount(i).address));
  out.push(...shownIndices(rotation, "sol").map((i) => solKeypair(i).publicKey.toBase58()));
  return out;
}

/* Asset catalogue for home/send. id matches data-crypto hooks. */
const CRYPTO_ASSETS = [
  { id: "btc", symbol: "BTC", name: "Bitcoin", color: "#f7931a", letter: "B" },
  { id: "eth", symbol: "ETH", name: "Ethereum", color: "#627eea", letter: "E" },
  { id: "sol", symbol: "SOL", name: "Solana", color: "#14b87a", letter: "S" },
  { id: "bnb", symbol: "BNB", name: "BNB Chain", color: "#c99a12", letter: "B" },
];
const STABLE_ASSETS = [
  { id: "usdt", symbol: "USDT", name: "Tether USD", color: "#26a17b", letter: "$" },
  { id: "usdc", symbol: "USDC", name: "USD Coin", color: "#2775ca", letter: "$" },
  { id: "dai", symbol: "DAI", name: "Dai", color: "#c9a24b", letter: "$" },
];
const TOKEN_MARKS = {
  BTC: '<circle cx="20" cy="20" r="20" fill="#f7931a"/><text x="20" y="27" text-anchor="middle" font-size="22" font-weight="700" fill="#fff">₿</text>',
  ETH: '<circle cx="20" cy="20" r="20" fill="#627eea"/><path d="M20 6l8 14-8 5-8-5z" fill="#fff" opacity=".9"/><path d="M20 28l8-4-8 10-8-10z" fill="#fff" opacity=".65"/>',
  SOL: '<circle cx="20" cy="20" r="20" fill="#111"/><path d="M12 13h13l-3 4H9zM12 19h13l-3 4H9zM12 25h13l-3 4H9z" fill="#14f195"/>',
  BNB: '<circle cx="20" cy="20" r="20" fill="#f0b90b"/><path d="M20 11l4.5 4.5L20 20l-4.5-4.5zM11 20l4.5-4.5L20 20l-4.5 4.5zM29 20l-4.5-4.5L20 20l4.5 4.5zM20 20l4.5 4.5L20 29l-4.5-4.5z" fill="#fff"/>',
  USDT: '<circle cx="20" cy="20" r="20" fill="#26a17b"/><path d="M11 13h18v4h-7v11h-4V17h-7z" fill="#fff"/>',
  USDC: '<circle cx="20" cy="20" r="20" fill="#2775ca"/><text x="20" y="27" text-anchor="middle" font-size="20" font-weight="700" fill="#fff">$</text>',
  DAI: '<circle cx="20" cy="20" r="20" fill="#f5ac37"/><path d="M13 12h6a8 8 0 010 16h-6z" fill="#fff"/>',
};
const coinIcon = (a) =>
  `<span class="coin-ico"><svg viewBox="0 0 40 40" width="40" height="40" role="img" aria-label="${a.symbol}">${TOKEN_MARKS[a.symbol] || ""}</svg></span>`;


/* ---------------- shell ---------------- */

const NAV = [
  { id: "home", label: () => tr("home"),
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11 12 3l9 8v10a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1z"/></svg>' },
  { id: "trade", label: () => "Trade",
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg>' },
  { id: "agent", label: () => tr("aiAgent"),
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M8 4h8"/><circle cx="9" cy="14" r="1" fill="currentColor"/><circle cx="15" cy="14" r="1" fill="currentColor"/></svg>' },
  { id: "search", label: () => tr("search"),
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' },
  { id: "settings", label: () => tr("settings"),
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3.2"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2-1.2L14.2 3h-4l-.4 2.7a7 7 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2 1.2l.4 2.7h4l.4-2.7a7 7 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z"/></svg>' },
];

function topbar() {
  return `<header class="topbar">
    <button class="logo-btn" data-logo-settings aria-label="${esc(tr("openSettings"))}">${logoHtml(44)}</button>
    <div class="brand"><div>
      <div class="brand-name">OS Non-custodial Wallet</div>
      <div class="brand-tag">${esc(tr("tagline"))}</div>
    </div></div>
    <div class="topbar-spacer"></div>
    <label class="langrow"><select id="language" aria-label="${esc(tr("language"))}">
      ${LANGUAGES.map((l) => `<option value="${l.code}" ${l.code === lang ? "selected" : ""}>${esc(l.name)}</option>`).join("")}
    </select></label>
  </header>`;
}

function bottomNav() {
  if (!mnemonic) return "";
  return `<nav class="bottomnav">${NAV.map((n) => `
    <button data-nav="${n.id}" class="${view === n.id ? "active" : ""}">${n.icon}<span>${esc(n.label())}</span></button>`).join("")}
  </nav>`;
}

function sheetHtml() {
  if (!sheet) return "";
  if (sheet === "receive-network") {
    const rows = [
      ...NETWORKS.map((n) => ({ chain: "evm", id: n.id, symbol: n.symbol, name: n.name })),
      { chain: "btc", id: "btc-mainnet", symbol: "BTC", name: btcNetwork().name },
      { chain: "sol", id: "sol-mainnet", symbol: "SOL", name: solNetwork().name },
    ];
    return `<div class="sheet-backdrop" data-sheet-close><div class="sheet" role="dialog">
      <div class="sheet-grab"></div><h2>${esc(tr("chooseNetwork"))}</h2>
      ${rows.map((r) => `<button class="network-row" data-receive-net="${r.chain}:${r.id}">
        <span class="coin-ico" style="background:#374151">${esc(r.symbol[0])}</span>
        <span class="asset-main"><span class="asset-name">${esc(r.name)}</span>
        <div class="asset-sub">${esc(r.symbol)} · ${esc(tr("zeroFeeShort"))}</div></span>
        <span aria-hidden="true">&gt;</span></button>`).join("")}
    </div></div>`;
  }
  if (sheet === "send-asset") {
    return `<div class="sheet-backdrop" data-sheet-close><div class="sheet" role="dialog">
      <div class="sheet-grab"></div><h2>${esc(tr("chooseNetwork"))}</h2>
      ${sendOptions().map((o, i) => `<button class="network-row" data-send-asset="${i}">
        <span class="coin-ico" style="background:#374151">${esc(o.symbol[0])}</span>
        <span class="asset-main"><span class="asset-name">${esc(o.symbol)}</span>
        <div class="asset-sub">${esc(o.networkName)}</div></span>
        <span aria-hidden="true">&gt;</span></button>`).join("")}
    </div></div>`;
  }
  return "";
}

function render() {
  document.documentElement.lang = lang;
  document.documentElement.dir = isRtlLanguage(lang) ? "rtl" : "ltr";
  const accent = ACCENTS[custom.accent] || ACCENTS.green;
  document.documentElement.style.setProperty("--accent", accent.accent);
  document.documentElement.style.setProperty("--accent-dark", accent.dark);
  document.documentElement.style.setProperty("--accent-tint", accent.tint);
  const screens = {
    welcome: viewWelcome, create: viewCreate, import: viewImport,
    unlock: viewUnlock, home: viewHome, trade: viewTrade, agent: viewAgent,
    search: viewSearch, settings: viewSettings, receive: viewReceive,
    send: viewSend, confirm: viewConfirm, addresses: viewAddresses,
  };
  app.innerHTML = `${topbar()}
    ${error ? `<div class="error">${esc(error)}</div>` : ""}
    ${notice ? `<div class="ok">${esc(notice)}</div>` : ""}
    ${(screens[view] || viewHome)()}
    ${bottomNav()}${sheetHtml()}`;
  afterRender();
}

function go(next) {
  if (!mnemonic && !["welcome", "create", "import", "unlock", "settings"].includes(next)) {
    next = hasVault() ? "unlock" : "welcome";
  }
  if (next !== view) prevView = view;
  view = next; error = ""; notice = ""; sheet = null;
  if (next !== "trade") stopTradeTimer();
  render();
  window.scrollTo(0, 0);
}
function openSettings() {
  settingsSeedShown = false; settingsSeed = "";
  go("settings");
}
function lockWallet() {
  stopPriceTicker();
  mnemonic = null; prepared = null; settingsSeedShown = false; settingsSeed = "";
  stopTradeTimer();
  view = hasVault() ? "unlock" : "welcome";
  error = ""; notice = ""; sheet = null;
  render();
}

/* ---------------- auth screens ---------------- */

let pendingMnemonic = "";
let seedConfirmed = false;

function viewWelcome() {
  const has = hasVault();
  return `<div class="narrow"><div class="welcome">
    <button class="logo-btn" data-logo-settings aria-label="${esc(tr("openSettings"))}">${logoHtml(88)}</button>
    <h1>${esc(has ? tr("welcomeBack") : tr("welcomeTitle"))}</h1>
    <p class="muted">${esc(tr("welcomeBody"))}</p>
    <p class="muted small">${esc(tr("privacyBody"))}</p>
    <div class="welcome-actions">
      ${has
        ? `<button class="btn btn-block" data-nav="unlock">${esc(tr("unlock"))}</button>`
        : `<button class="btn btn-block" data-action="create">${esc(tr("create"))}</button>
           <button class="btn btn-light btn-block" data-nav="import">${esc(tr("import"))}</button>`}
    </div>
    <p class="footer-note">${esc(tr("footer"))}</p>
  </div></div>`;
}

function strengthHtml(pw) {
  const s = passwordStrength(pw);
  return `<div class="score-bar"><div class="score-fill" style="width:${s.score}%"></div></div>
    <div class="tiny muted">${esc(tr("passwordStrength"))}: ${esc(tr("pw_" + s.label))} · ${esc(tr("pwHint"))}</div>`;
}

function viewCreate() {
  const words = pendingMnemonic.split(" ");
  return `<div class="narrow"><div class="card">
    <h1>${esc(tr("writeSeed"))}</h1>
    <p class="muted">${esc(tr("seedBody"))}</p>
    <div class="seed-grid">${words.map((w, i) =>
      `<div class="seed-word"><b>${i + 1}</b>${esc(w)}</div>`).join("")}</div>
    <label class="check-row"><input type="checkbox" id="seed-check" ${seedConfirmed ? "checked" : ""}>
      <span>${esc(tr("writtenCheck"))}</span></label>
    <div class="field"><label>${esc(tr("setPassword"))}</label>
      <input id="pw1" type="password" autocomplete="new-password"></div>
    <div id="pw-strength"></div>
    <div class="field"><label>${esc(tr("repeatPassword"))}</label>
      <input id="pw2" type="password" autocomplete="new-password"></div>
    <button class="btn btn-block" data-action="save-created">${esc(tr("saveWallet"))}</button>
    <p style="margin-top:12px"><button class="btn btn-light btn-sm" data-nav="welcome">${esc(tr("back"))}</button></p>
  </div></div>`;
}

function viewImport() {
  return `<div class="narrow"><div class="card">
    <h1>${esc(tr("importTitle"))}</h1>
    <p class="muted">${esc(tr("importBody"))}</p>
    <div class="field"><label>${esc(tr("seedPhrase"))}</label>
      <textarea id="import-seed" rows="4" autocomplete="off" spellcheck="false"></textarea></div>
    <div class="field"><label>${esc(tr("setPassword"))}</label>
      <input id="pw1" type="password" autocomplete="new-password"></div>
    <div id="pw-strength"></div>
    <div class="field"><label>${esc(tr("repeatPassword"))}</label>
      <input id="pw2" type="password" autocomplete="new-password"></div>
    <button class="btn btn-block" data-action="save-imported">${esc(tr("importSave"))}</button>
    <p style="margin-top:12px"><button class="btn btn-light btn-sm" data-nav="welcome">${esc(tr("back"))}</button></p>
  </div></div>`;
}

function viewUnlock() {
  const wait = Math.ceil(lockoutRemainingMs() / 1000);
  return `<div class="narrow"><div class="welcome">
    <button class="logo-btn" data-logo-settings aria-label="${esc(tr("openSettings"))}">${logoHtml(72)}</button>
    <h1>${esc(tr("welcomeBack"))}</h1>
    <p class="muted">${esc(tr("autoLock"))}</p>
    ${wait > 0 ? `<div class="notice">${esc(tr("lockoutWait", { seconds: wait }))}</div>` : ""}
    <div class="welcome-actions">
      <div class="field" style="text-align:start"><label>${esc(tr("password"))}</label>
        <input id="unlock-pw" type="password" autocomplete="current-password"
          placeholder="${esc(tr("passwordPlaceholder"))}"></div>
      <button class="btn btn-block" data-action="unlock" ${wait > 0 ? "disabled" : ""}>${esc(tr("unlock"))}</button>
    </div>
    <p class="footer-note">${esc(tr("footer"))}</p>
  </div></div>`;
}

async function saveNewWallet(phrase, pw1, pw2) {
  if (pw1.length < 8) throw new Error(tr("setPassword"));
  if (pw1 !== pw2) throw new Error("Passwords do not match.");
  passwordScore = passwordStrength(pw1).score;
  saveVault(await encryptVault(phrase, pw1));
  mnemonic = phrase;
  pendingMnemonic = "";
  go("home");
  loadHomeData();
}

/* ---------------- balances & prices ---------------- */

function fmtAmount(n, digits = 6) {
  const v = Number(n);
  if (!Number.isFinite(v) || v === 0) return "0";
  return v.toLocaleString("en-US", { maximumFractionDigits: digits });
}

async function loadHomeData() {
  if (!mnemonic || balancesLoading) return;
  balancesLoading = true;
  try {
    const [spot] = await Promise.all([marketApi.prices().then((r) => r.data.prices).catch(() => ({}))]);
    prices = { ...prices, ...spot };
    const eth = NETWORKS[0], bnb = NETWORKS.find((n) => n.id === "bnb");
    const evmIdx = shownIndices(rotation, "evm").slice(0, 5);
    const solIdx = shownIndices(rotation, "sol").slice(0, 5);
    const sumEvm = async (network) => {
      const rows = await Promise.all(evmIdx.map((i) =>
        getBalance(network, evmWallet(i).address).catch(() => null)));
      return rows.reduce((a, r) => a + (r ? Number(r.formatted) : 0), 0);
    };
    const [ethBal, bnbBal, btcScan, solRows] = await Promise.all([
      sumEvm(eth), sumEvm(bnb),
      btcScanBalances(btcNetwork(),
        shownIndices(rotation, "btc-mainnet").slice(0, 10).map((i) => btcAccount(i)))
        .catch(() => null),
      Promise.all(solIdx.map((i) =>
        solBalance(solNetwork(), solKeypair(i).publicKey.toBase58()).catch(() => null))),
    ]);
    balances.btc = { amount: btcScan ? Number(btcScan.totalFormatted) : 0 };
    balances.eth = { amount: ethBal };
    balances.bnb = { amount: bnbBal };
    balances.sol = { amount: solRows.reduce((a, r) => a + (r ? Number(r.formatted) : 0), 0) };
    // Stablecoins on Ethereum (primary + shown rotated addresses).
    for (const asset of STABLE_ASSETS) {
      const token = tokensForNetwork("evm", "ethereum")
        .find((x) => x.symbol === asset.symbol);
      if (!token) { balances[asset.id] = { amount: 0 }; continue; }
      const rows = await Promise.all(evmIdx.map((i) =>
        erc20Balance(eth, token, evmWallet(i).address).catch(() => null)));
      balances[asset.id] = {
        amount: rows.reduce((a, r) => a + (r ? Number(r.formatted) : 0), 0),
      };
    }
    // Token panel for the selected EVM network.
    await loadTokenPanel();
  } finally {
    balancesLoading = false;
    if (view === "home") render();
  }
}

let tokenRows = [];
async function loadTokenPanel() {
  const network = evmNetwork();
  const tokens = tokensForNetwork("evm", network.id);
  tokenRows = await Promise.all(tokens.map(async (token) => {
    const r = await erc20Balance(network, token, primaryEvmAddress()).catch(() => null);
    return { token, amount: r ? Number(r.formatted) : 0 };
  }));
}

function totalUsd() {
  let total = 0;
  for (const a of [...CRYPTO_ASSETS, ...STABLE_ASSETS]) {
    const amt = balances[a.id]?.amount || 0;
    const px = prices[a.symbol]?.usd;
    if (amt > 0 && px > 0) total += amt * px;
  }
  return total;
}
function heroUsdHtml() {
  const total = hideBalance ? 0 : totalUsd();
  const [whole, dec] = total.toLocaleString("en-US",
    { minimumFractionDigits: 2, maximumFractionDigits: 2 }).split(".");
  return hideBalance
    ? `$••••<span class="dec">.••</span>`
    : `$${whole}<span class="dec">.${dec}</span>`;
}

/* -------- live prices: WebSocket stream, 1s REST fallback -------- */

function flashEl(el, dir) {
  if (!el || !dir) return;
  el.classList.remove("tick-up", "tick-down");
  void el.offsetWidth; // restart animation
  el.classList.add(dir === "up" ? "tick-up" : "tick-down");
  setTimeout(() => el.classList.remove("tick-up", "tick-down"), 650);
}

function applyPrices(next) {
    if (!next || !Object.keys(next).length) return;
    const prev = prices;
    prices = { ...prices, ...next };
    // Update price text in place (no re-render: inputs/scroll survive).
    document.querySelectorAll("[data-live-price]").forEach((el) => {
      const sym = el.dataset.livePrice;
      const px = next[sym]?.usd;
      if (!Number.isFinite(px)) return;
      el.textContent = formatUsd(px);
      flashEl(el, tickDirection(prev[sym]?.usd, px));
    });
    document.querySelectorAll("[data-live-change]").forEach((el) => {
      const ch = next[el.dataset.liveChange]?.change24h;
      if (!Number.isFinite(ch)) return;
      el.textContent = `${ch >= 0 ? "+" : ""}${ch.toFixed(2)}%`;
      el.classList.toggle("pos", ch >= 0);
      el.classList.toggle("neg", ch < 0);
    });
    document.querySelectorAll("[data-live-usd]").forEach((el) => {
      if (hideBalance) return;
      const sym = el.dataset.liveUsd;
      const asset = [...CRYPTO_ASSETS, ...STABLE_ASSETS].find((a) => a.symbol === sym);
      const amt = asset ? (balances[asset.id]?.amount || 0) : 0;
      const px = next[sym]?.usd;
      if (!Number.isFinite(px)) return;
      el.textContent = formatUsd(amt * px);
      flashEl(el, tickDirection(prev[sym]?.usd, px));
    });
    const hero = document.getElementById("hero-balance");
    if (hero && view === "home") {
      const before = hero.textContent;
      hero.innerHTML = heroUsdHtml();
      if (hero.textContent !== before) {
        const dir = tickDirection(prev.BTC?.usd, next.BTC?.usd);
        flashEl(hero, dir);
      }
    }
    // Trade screen: tick last price + last candle close, redraw chart.
    if (view === "trade" && trade.ticker) {
      const base = TRADE_PAIRS.find((x) => x.symbol === trade.pair)?.base;
      const px = next[base]?.usd;
      if (Number.isFinite(px)) {
        trade.ticker = { ...trade.ticker, last: px,
          changePct: Number.isFinite(next[base].change24h)
            ? next[base].change24h : trade.ticker.changePct };
        const last = trade.candles[trade.candles.length - 1];
        if (last) {
          last.close = px;
          last.high = Math.max(last.high, px);
          last.low = Math.min(last.low, px);
        }
        drawChart();
      }
    }
}


async function priceTick() {
  if (priceTickBusy || !mnemonic) return;
  if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
  priceTickBusy = true;
  try {
    const res = await marketApi.livePrices();
    applyPrices(res.data.prices || {});
  } catch { /* keep last real prices; next tick retries */ }
  finally { priceTickBusy = false; }
}

function startPriceTicker() {
  stopPriceTicker();
  if (!mnemonic) return;
  priceTick(); // immediate REST snapshot, then stream takes over
  // WebSocket stream: price pushes at exchange speed (~100ms),
  // small-token moves of 0.000001 tick the candle. If the socket
  // drops, fall back to the 1-second REST poll automatically.
  priceStreamStop = connectPriceStream(
    (next) => { if (mnemonic) applyPrices(next); },
    () => {
      priceStreamStop = null;
      if (mnemonic && !priceTimer) priceTimer = setInterval(priceTick, 1000);
    });
}
function stopPriceTicker() {
  if (priceTimer) { clearInterval(priceTimer); priceTimer = null; }
  if (priceStreamStop) { priceStreamStop(); priceStreamStop = null; }
}

/* ---------------- home ---------------- */

function assetRow(a) {
  const amt = balances[a.id]?.amount || 0;
  const px = prices[a.symbol];
  const usd = amt > 0 && px?.usd ? amt * px.usd : 0;
  const change = px?.change24h;
  return `<button class="asset-row" data-crypto="${a.id}">
    ${coinIcon(a)}
    <span class="asset-main"><span class="asset-name">${esc(a.name)}</span>
      <div class="asset-sub">${esc(a.symbol)}${change != null && Number.isFinite(change)
        ? ` · <span data-live-change="${a.symbol}" class="${change >= 0 ? "pos" : "neg"}">${change >= 0 ? "+" : ""}${change.toFixed(2)}%</span>` : ""}</div></span>
    <span class="asset-val">
      <div class="asset-amt">${hideBalance ? "••••" : fmtAmount(amt)}</div>
      <div class="asset-usd price-live" data-live-usd="${a.symbol}">${hideBalance ? "" : formatUsd(usd)}</div></span>
  </button>`;
}

function viewHome() {
  const sections = {
    stablecoins: custom.homeShow.stablecoins ? `<div class="card">
      <div class="section-title">${esc(tr("stablecoins"))}</div>
      ${STABLE_ASSETS.map(assetRow).join("")}</div>` : "",
    crypto: custom.homeShow.crypto ? `<div class="card">
      <div class="section-title">${esc(tr("crypto"))}</div>
      ${CRYPTO_ASSETS.map(assetRow).join("")}</div>` : "",
  };
  const ordered = custom.homeOrder.map((s) => sections[s]).join("");
  const watch = custom.watchlist.map((sym) => {
    const px = prices[sym];
    return `<button class="asset-row" data-watch="${sym}">
      <span class="coin-ico" style="background:#374151">${esc(sym[0])}</span>
      <span class="asset-main"><span class="asset-name">${esc(sym)}</span></span>
      <span class="asset-val"><div class="asset-amt price-live" data-live-price="${sym}">${px ? formatUsd(px.usd) : "—"}</div>
      <div class="asset-usd ${px?.change24h >= 0 ? "pos" : "neg"}" data-live-change="${sym}">${
        px && Number.isFinite(px.change24h)
          ? `${px.change24h >= 0 ? "+" : ""}${px.change24h.toFixed(2)}%` : ""}</div></span>
    </button>`;
  }).join("");
  return `<div class="home-grid">
    <div class="card">
      <div class="account-row">
        <button class="avatar logo-btn" data-logo-settings aria-label="${esc(tr("openSettings"))}">${avatarHtml()}</button>
        <div><div class="account-addr mono">${esc(shortAddr(primaryEvmAddress()))}</div>
        <div class="tiny muted">${esc(tr("freshAddressOn"))} · ${esc(tr("zeroFeeShort"))}</div></div>
        <button class="eye-btn" id="toggle-hide" aria-label="${esc(tr(hideBalance ? "showBalance" : "hideBalance"))}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>
        </button>
      </div>
      <div class="hero-balance price-live" id="hero-balance">${heroUsdHtml()}</div>
      <div class="hero-actions">
        <button class="btn" data-action="open-receive">${esc(tr("receivePrivately"))}</button>
        <button class="btn btn-light" data-action="open-send">${esc(tr("send"))}</button>
      </div>
      <div class="pill-row" style="margin-top:16px">
        <span class="chip">${esc(tr("autoLockOn"))}</span>
        <span class="chip">${esc(tr("zeroFeeShort"))}</span>
        <button class="chip" data-action="refresh">${balancesLoading ? esc(tr("loadingBalances")) : esc(tr("refresh"))}</button>
      </div>
    </div>
    <div class="home-sections">${ordered}</div>
    <div>
      <div class="card"><div class="section-title">${esc(tr("watchlist"))}</div>${watch}</div>
      <div class="card">
        <div class="row-between"><div class="section-title">${esc(tr("tokens"))}</div>
          <select id="token-network" aria-label="${esc(tr("network"))}">
            ${NETWORKS.map((n) => `<option value="${n.id}" ${n.id === evmNetworkId ? "selected" : ""}>${esc(n.name)}</option>`).join("")}
          </select></div>
        ${tokenRows.length ? tokenRows.map(({ token, amount }) => `
          <div class="asset-row" style="cursor:default">
            <span class="coin-ico" style="background:#4b5563">${esc(token.symbol[0])}</span>
            <span class="asset-main"><span class="asset-name">${esc(token.symbol)}</span>
            <div class="asset-sub">${esc(token.name)}</div></span>
            <span class="asset-val"><div class="asset-amt">${hideBalance ? "••••" : fmtAmount(amount)}</div></span>
          </div>`).join("") : `<p class="muted small">${esc(tr("loadingBalances"))}</p>`}
        <div class="field" style="margin-top:14px"><label>${esc(tr("addToken"))} — ${esc(tr("contractAddress"))}</label>
          <input id="custom-token" placeholder="0x…" autocomplete="off"></div>
        <button class="btn btn-light btn-sm" data-action="add-token">${esc(tr("addToken"))}</button>
        <p class="tiny muted" style="margin-top:10px">${esc(tr("tokenNote"))}</p>
      </div>
    </div>
  </div>`;
}

/* ---------------- receive ---------------- */

function openReceive(chain, networkId) {
  let address, symbol, networkName, index;
  if (chain === "evm") {
    evmNetworkId = networkId;
    index = 0; // single main address, never rotates
    address = evmWallet(index).address;
    symbol = evmNetwork().symbol; networkName = evmNetwork().name;
  } else if (chain === "btc") {
    index = 0;
    address = btcAccount(index).address;
    symbol = "BTC"; networkName = btcNetwork().name;
  } else {
    index = 0;
    address = solKeypair(index).publicKey.toBase58();
    symbol = "SOL"; networkName = solNetwork().name;
  }
  saveRotation(rotation);
  receiveSel = { chain, networkId, symbol, networkName, address, index };
  go("receive");
}

function viewReceive() {
  if (!receiveSel) return viewHome();
  const r = receiveSel;
  return `<div class="narrow"><div class="card" style="text-align:center">
    <h2>${esc(tr("onNetwork", { symbol: r.symbol, network: r.networkName }))}</h2>
    <p class="muted small">${esc(tr("freshPrivateCaption"))}</p>
    <div class="qr-box"><canvas id="receive-qr" width="280" height="280"></canvas></div>
    <div class="addr-box mono">${esc(r.address)}</div>
    <div class="row" style="justify-content:center">
      <button class="btn" data-action="copy-receive">${esc(tr("copyAddress"))}</button>
      <button class="btn btn-light" data-action="open-receive">${esc(tr("chooseNetwork"))}</button>
    </div>
    <p class="tiny muted" style="margin-top:14px">${esc(tr("receiveNote"))}</p>
    <p class="tiny muted">${esc(tr("tokenNote"))}</p>
  </div></div>`;
}

/* ---------------- send ---------------- */

function sendOptions() {
  const opts = [];
  for (const n of NETWORKS) {
    opts.push({ chain: "evm", networkId: n.id, symbol: n.symbol,
      networkName: n.name, token: null });
    for (const token of tokensForNetwork("evm", n.id).filter((x) => x.stable)) {
      opts.push({ chain: "evm", networkId: n.id, symbol: token.symbol,
        networkName: n.name, token });
    }
  }
  opts.push({ chain: "btc", networkId: "btc-mainnet", symbol: "BTC",
    networkName: btcNetwork().name, token: null });
  opts.push({ chain: "sol", networkId: "sol-mainnet", symbol: "SOL",
    networkName: solNetwork().name, token: null });
  for (const token of tokensForNetwork("sol", "sol-mainnet")) {
    opts.push({ chain: "sol", networkId: "sol-mainnet", symbol: token.symbol,
      networkName: solNetwork().name, token });
  }
  return opts;
}

function viewSend() {
  const o = sendSel || sendOptions()[0];
  return `<div class="send-grid">
    <div class="card">
      <h1>${esc(tr("sendTitle", { symbol: o.symbol }))}</h1>
      <p class="muted small">${esc(o.networkName)} · ${esc(tr("zeroFee"))}</p>
      <button class="network-row" data-action="open-send">
        <span class="coin-ico" style="background:#374151">${esc(o.symbol[0])}</span>
        <span class="asset-main"><span class="asset-name">${esc(o.symbol)}</span>
        <div class="asset-sub">${esc(o.networkName)}</div></span><span>&gt;</span>
      </button>
      <div class="field" style="margin-top:14px"><label>${esc(tr("recipient"))}</label>
        <input id="send-recipient" class="mono" autocomplete="off" spellcheck="false"
          value="${esc(sendRecipient)}"></div>
      <p class="tiny muted">${esc(tr("clipboardWarn"))}</p>
      <button class="btn btn-block" data-action="review-send">${esc(tr("review"))}</button>
    </div>
    <div class="card">
      <div class="tiny muted" style="text-align:center">${esc(tr("amount", { symbol: o.symbol }))}</div>
      <div class="amount-big">${esc(sendAmount || "0")}</div>
      <div class="keypad">${["1","2","3","4","5","6","7","8","9",".","0","Del"].map((k) =>
        `<button data-key="${k}">${k}</button>`).join("")}</div>
    </div>
  </div>`;
}

async function reviewSend() {
  const o = sendSel || sendOptions()[0];
  sendRecipient = document.getElementById("send-recipient")?.value.trim() || "";
  if (!sendRecipient) throw new Error(tr("recipient"));
  if (!(Number(sendAmount) > 0)) throw new Error(tr("amount", { symbol: o.symbol }));
  let detail = "", feeText = "", balanceAmount = 0;
  if (o.chain === "evm") {
    const network = NETWORKS.find((n) => n.id === o.networkId);
    const wallet = evmWallet(0);
    if (o.token) {
      prepared = { kind: "erc20", option: o,
        tx: await prepareErc20Send(network, wallet, o.token, sendRecipient, sendAmount) };
      feeText = `${ethers.formatEther(prepared.tx.gasCost)} ${network.symbol}`;
      balanceAmount = Number(ethers.formatUnits(prepared.tx.tokenBalance, o.token.decimals));
    } else {
      prepared = { kind: "evm", option: o,
        tx: await prepareSend(network, wallet, sendRecipient, sendAmount) };
      feeText = `${ethers.formatEther(prepared.tx.gasCost)} ${network.symbol}`;
      balanceAmount = Number(ethers.formatEther(prepared.tx.balance));
    }
  } else if (o.chain === "btc") {
    const accounts = shownIndices(rotation, "btc-mainnet").map((i) => btcAccount(i));
    const change = btcAccount(currentIndex(rotation, "btc-mainnet"));
    prepared = { kind: "btc", option: o,
      tx: await prepareBtcSend(btcNetwork(), accounts, sendRecipient, sendAmount, change) };
    feeText = `${(Number(prepared.tx.feeSats) / 1e8).toFixed(8)} BTC`;
    detail = prepared.tx.fromAddresses.length > 1 ? tr("btcSendNote") : "";
    balanceAmount = balances.btc?.amount || 0;
  } else {
    const keypair = solKeypair(0);
    if (o.token) {
      prepared = { kind: "spl", option: o, keypair,
        tx: await prepareSplSend(solNetwork(), keypair, o.token, sendRecipient, sendAmount) };
      feeText = prepared.tx.needsAta ? "~0.00204 SOL (rent) + fee" : "0.000005 SOL";
    } else {
      prepared = { kind: "sol", option: o, keypair,
        tx: await prepareSolSend(solNetwork(), keypair, sendRecipient, sendAmount) };
      feeText = "0.000005 SOL";
    }
    balanceAmount = balances.sol?.amount || 0;
  }
  prepared.feeText = feeText;
  prepared.detail = detail;
  prepared.balanceAmount = balanceAmount;
  prepared.warnings = recipientWarnings(sendRecipient, ownAddresses(),
    o.chain === "evm" ? "evm" : o.chain);
  go("confirm");
}

function viewConfirm() {
  if (!prepared) return viewSend();
  const o = prepared.option;
  const warnText = {
    ownAddress: tr("warnOwnAddress"), lookalike: tr("warnLookalike"),
    checksumCase: tr("warnChecksum"),
  };
  return `<div class="narrow"><div class="card">
    <h1>${esc(tr("confirmTitle"))}</h1>
    <div class="notice">${esc(tr("confirmMainnet"))}</div>
    <p><b>${esc(sendAmount)} ${esc(o.symbol)}</b> · ${esc(o.networkName)}</p>
    <p class="tiny muted">${esc(tr("recipient"))}</p>
    <div class="addr-box mono">${esc(sendRecipient)}</div>
    <p class="small">${esc(tr("networkFee"))}: <b>${esc(prepared.feeText)}</b> · ${esc(tr("zeroFeeShort"))}</p>
    ${prepared.detail ? `<p class="small muted">${esc(prepared.detail)}</p>` : ""}
    ${prepared.warnings.map((w) => `<div class="notice">${esc(warnText[w] || w)}</div>`).join("")}
    ${isLargeSend(sendAmount, prepared.balanceAmount)
      ? `<div class="notice">${esc(tr("warnLargeSend"))}</div>` : ""}
    <p class="small muted">${esc(tr("verifyRecipient"))} ${esc(tr("signingNote"))}</p>
    <div class="row">
      <button class="btn" data-action="sign-send">${esc(tr("signSend"))}</button>
      <button class="btn btn-light" data-nav="send">${esc(tr("cancel"))}</button>
    </div>
  </div></div>`;
}

async function signSend() {
  const p = prepared;
  let result = "";
  if (p.kind === "evm") result = (await sendPrepared(p.tx)).hash;
  else if (p.kind === "erc20") result = (await sendPreparedErc20(p.tx)).hash;
  else if (p.kind === "btc") result = (await broadcastBtc(btcNetwork(), null, p.tx)).txid;
  else if (p.kind === "sol") result = (await sendSol(p.keypair, p.tx)).signature;
  else if (p.kind === "spl") result = (await sendPreparedSpl(p.keypair, p.option.token, p.tx)).signature;
  prepared = null; sendAmount = ""; sendRecipient = "";
  go("home");
  notice = `${tr("sent")} ${result}`;
  render();
  loadHomeData();
}

/* ---------------- addresses ---------------- */

function viewAddresses() {
  const groups = [
    { title: "EVM", rows: shownIndices(rotation, "evm").map((i) =>
      ({ i, address: evmWallet(i).address })) },
    { title: "Bitcoin", rows: shownIndices(rotation, "btc-mainnet").map((i) =>
      ({ i, address: btcAccount(i).address })) },
    { title: "Solana", rows: shownIndices(rotation, "sol").map((i) =>
      ({ i, address: solKeypair(i).publicKey.toBase58() })) },
  ];
  return `<div class="settings-grid">${groups.map((g) => `<div class="card">
    <h2>${esc(g.title)}</h2>
    ${g.rows.map((r) => `<div class="switch-row">
      <span class="mono small">#${r.i} ${esc(shortAddr(r.address))}</span>
      <button class="btn btn-light btn-sm" data-copy="${esc(r.address)}">${esc(tr("copyAddress"))}</button>
    </div>`).join("")}
  </div>`).join("")}</div>
  <p class="muted small" style="margin-top:14px">${esc(tr("privacyNotes"))}</p>`;
}


/* ---------------- trade: own canvas chart ---------------- */

function stopTradeTimer() {
  if (trade.timer) { clearInterval(trade.timer); trade.timer = null; }
}

async function loadTrade() {
  const seq = ++trade.seq;
  if (!trade.candles.length) { trade.status = "loading"; if (view === "trade") render(); }
  try {
    const res = await marketApi.candles(trade.pair, trade.tf);
    const { candles, ticker } = res.data;
    const source = res.meta.source;
    if (seq !== trade.seq) return;
    trade.candles = candles; trade.ticker = ticker; trade.source = source;
    trade.status = "ready"; trade.error = "";
  } catch (err) {
    if (seq !== trade.seq) return;
    trade.status = "error"; trade.error = err.message;
  }
  if (view === "trade") render();
}

function startTrade() {
  loadTrade();
  stopTradeTimer();
  trade.timer = setInterval(() => { if (view === "trade" && mnemonic) loadTrade(); }, 15000);
}

function drawChart() {
  const canvas = document.getElementById("trade-chart");
  if (!canvas || !trade.candles.length) return;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  canvas.width = w * dpr; canvas.height = h * dpr;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  const candles = trade.candles;
  const ind = indicators(candles, custom.agent);
  const padR = 64, padT = 12, volH = Math.round(h * 0.14), padB = 22;
  const plotW = w - padR, plotH = h - padT - volH - padB;
  let hi = Math.max(...candles.map((c) => c.high));
  let lo = Math.min(...candles.map((c) => c.low));
  const pad = (hi - lo) * 0.06 || hi * 0.01;
  hi += pad; lo -= pad;
  const x = (i) => (i + 0.5) * (plotW / candles.length);
  const y = (p) => padT + (1 - (p - lo) / (hi - lo)) * plotH;
  const step = plotW / candles.length;
  const bodyW = Math.max(1, Math.min(9, step * 0.65));
  // grid + price labels
  ctx.font = "11px system-ui"; ctx.fillStyle = "#8a8f98"; ctx.strokeStyle = "#eeeee8";
  for (let g = 0; g <= 4; g++) {
    const price = lo + ((hi - lo) * g) / 4;
    const yy = y(price);
    ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(plotW, yy); ctx.stroke();
    ctx.fillText(price >= 100 ? price.toFixed(0) : price.toFixed(2), plotW + 7, yy + 4);
  }
  // volume
  const maxVol = Math.max(...candles.map((c) => c.volume), 1);
  candles.forEach((c, i) => {
    const vh = (c.volume / maxVol) * volH;
    ctx.fillStyle = c.close >= c.open ? "rgba(14,122,79,.35)" : "rgba(192,57,43,.35)";
    ctx.fillRect(x(i) - bodyW / 2, padT + plotH + (volH - vh), bodyW, vh);
  });
  // candles
  candles.forEach((c, i) => {
    const up = c.close >= c.open;
    ctx.strokeStyle = up ? "#0e7a4f" : "#c0392b";
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath(); ctx.moveTo(x(i), y(c.high)); ctx.lineTo(x(i), y(c.low)); ctx.stroke();
    const top = y(Math.max(c.open, c.close));
    const height = Math.max(1, Math.abs(y(c.open) - y(c.close)));
    ctx.fillRect(x(i) - bodyW / 2, top, bodyW, height);
  });
  // MA / EMA lines
  const line = (series, color) => {
    ctx.strokeStyle = color; ctx.lineWidth = 1.6; ctx.beginPath();
    let started = false;
    series.forEach((v, i) => {
      if (v == null) return;
      if (!started) { ctx.moveTo(x(i), y(v)); started = true; }
      else ctx.lineTo(x(i), y(v));
    });
    ctx.stroke(); ctx.lineWidth = 1;
  };
  line(ind.ma, "#e08a00");
  line(ind.ema, "#2563eb");
  // last price dashed line + tag
  const last = candles[candles.length - 1];
  ctx.strokeStyle = last.close >= last.open ? "#0e7a4f" : "#c0392b";
  ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(0, y(last.close)); ctx.lineTo(plotW, y(last.close)); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = ctx.strokeStyle;
  ctx.fillRect(plotW + 2, y(last.close) - 10, padR - 4, 20);
  ctx.fillStyle = "#fff"; ctx.font = "bold 11px system-ui";
  ctx.fillText(last.close >= 100 ? last.close.toFixed(0) : last.close.toFixed(2),
    plotW + 7, y(last.close) + 4);
  // crosshair
  if (trade.hover >= 0 && trade.hover < candles.length) {
    const c = candles[trade.hover];
    ctx.strokeStyle = "#b9bcc2"; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(x(trade.hover), padT);
    ctx.lineTo(x(trade.hover), padT + plotH + volH); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, y(c.close)); ctx.lineTo(plotW, y(c.close)); ctx.stroke();
    ctx.setLineDash([]);
  }
  // time labels
  ctx.fillStyle = "#8a8f98"; ctx.font = "11px system-ui";
  [0, Math.floor(candles.length / 2), candles.length - 1].forEach((i) => {
    const d = new Date(candles[i].time);
    const label = trade.tf === "1d"
      ? d.toLocaleDateString(undefined, { month: "short", day: "numeric" })
      : d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
    ctx.fillText(label, Math.min(x(i) - 18, plotW - 44), h - 6);
  });
  updateOhlcReadout();
}

function updateOhlcReadout() {
  const el = document.getElementById("chart-ohlc");
  if (!el || !trade.candles.length) return;
  const i = trade.hover >= 0 ? trade.hover : trade.candles.length - 1;
  const c = trade.candles[i];
  const chg = c.open ? ((c.close - c.open) / c.open) * 100 : 0;
  el.textContent =
    `${new Date(c.time).toLocaleString()}  O ${c.open}  H ${c.high}  L ${c.low}  ` +
    `C ${c.close}  ${chg >= 0 ? "+" : ""}${chg.toFixed(2)}%  Vol ${fmtAmount(c.volume, 2)}`;
}

const REASON_KEYS = {
  emaAboveMa: "chart_trendUp", emaBelowMa: "chart_trendDown",
  priceAboveEma: "chart_aboveEma", priceBelowEma: "chart_belowEma",
  rsiOversold: "chart_rsiOversold", rsiOverbought: "chart_rsiOverbought",
  rsiNeutral: "chart_rsiNeutral",
};

function viewTrade() {
  const pair = TRADE_PAIRS.find((p) => p.symbol === trade.pair);
  const tkr = trade.ticker;
  const analysis = trade.candles.length
    ? analyzeChart(trade.candles, pair, custom.agent) : null;
  const stat = (label, value) =>
    `<div class="stat"><span>${esc(label)}</span><b>${esc(value)}</b></div>`;
  return `<div class="trade-grid">
    <div class="card">
      <div class="row-between">
        <h2>${esc(tr("liveChart"))} · ${esc(pair.name)}</h2>
        <span class="chip">${agentSettings.paperMode ? esc(tr("paperMode")) : esc(tr("liveMode"))}</span>
      </div>
      <div class="pill-row" style="margin:10px 0">
        ${TRADE_PAIRS.map((p) => `<button class="pill ${p.symbol === trade.pair ? "active" : ""}"
          data-pair="${p.symbol}">${esc(p.base)}</button>`).join("")}
      </div>
      <div class="hero-balance price-live" id="trade-price" data-live-price="${esc(pair.base)}" style="font-size:40px">${tkr ? formatUsd(tkr.last) : "—"}</div>
      <div data-live-change="${esc(pair.base)}" class="${tkr?.changePct >= 0 ? "pos" : "neg"}" style="font-weight:650">
        ${tkr && Number.isFinite(tkr.changePct)
          ? `${tkr.changePct >= 0 ? "+" : ""}${tkr.changePct.toFixed(2)}% · 24h` : ""}</div>
      <div class="stat-grid">
        ${stat("24H HIGH", tkr && Number.isFinite(tkr.high) ? formatUsd(tkr.high) : "—")}
        ${stat("24H LOW", tkr && Number.isFinite(tkr.low) ? formatUsd(tkr.low) : "—")}
        ${stat("24H VOLUME", tkr && Number.isFinite(tkr.quoteVolume) ? formatUsd(tkr.quoteVolume) : "—")}
        ${stat("24H CHANGE", tkr && Number.isFinite(tkr.changePct) ? `${tkr.changePct.toFixed(2)}%` : "—")}
      </div>
      <div class="pill-row">
        ${TIMEFRAMES.map((tf) => `<button class="pill ${tf === trade.tf ? "active" : ""}"
          data-tf="${tf}">${timeframeLabel(tf)}</button>`).join("")}
        <span class="chip"><span class="pos">●</span> ${esc(tr("live"))}${trade.source ? ` · ${esc(trade.source)}` : ""}</span>
      </div>
      ${trade.status === "loading" && !trade.candles.length
        ? `<div class="chart-state"><div class="spinner"></div>${esc(tr("chartLoading"))}</div>`
        : trade.status === "error" && !trade.candles.length
          ? `<div class="chart-state"><p><b>${esc(tr("chartUnavailable"))}</b></p>
             <p class="small">${esc(tr("chartUnavailableBody"))}</p>
             <p class="tiny mono">${esc(trade.error)}</p>
             <button class="btn btn-sm" data-action="retry-chart">${esc(tr("refresh"))}</button></div>`
          : `<div class="chart-wrap"><canvas id="trade-chart" class="chart-canvas"></canvas></div>
             <div class="chart-ohlc" id="chart-ohlc"></div>`}
      <p class="tiny muted">${esc(tr("chartLegend"))}
        ${trade.source ? esc(tr("chartSource", { source: trade.source })) : ""}</p>
    </div>
    <div>
      <div class="card">
        <h3>${esc(tr("agentSays"))}</h3>
        ${analysis ? `<p><b class="${analysis.action === "buy" ? "pos" : analysis.action === "sell" ? "neg" : ""}">
            ${esc(tr(analysis.action))} ${esc(pair.base)}</b>
            · RSI ${analysis.rsi != null ? analysis.rsi.toFixed(0) : "—"}</p>
          <ul class="small" style="margin:6px 0;padding-inline-start:18px">
            ${analysis.reasons.map((r) => `<li>${esc(tr(REASON_KEYS[r] || r))}</li>`).join("")}
          </ul>`
          : `<p class="muted small">${esc(tr("indicatorsUnavailable"))}</p>`}
        <div class="notice" style="margin-top:10px">${esc(tr("agentRisk"))}</div>
      </div>
      <div class="card">
        <h3>${esc(tr("buy"))} / ${esc(tr("sell"))} ${esc(pair.base)}</h3>
        <div class="field"><label>${esc(tr("tradeAmount"))}</label>
          <input id="trade-amount" type="number" min="1" value="${esc(trade.amountUsd)}"></div>
        <div class="buy-sell">
          <button class="btn btn-buy" data-manual-trade="buy" ${analysis ? "" : "disabled"}>${esc(tr("buy"))}</button>
          <button class="btn btn-sell" data-manual-trade="sell" ${analysis ? "" : "disabled"}>${esc(tr("sell"))}</button>
        </div>
        <p class="tiny muted" style="margin-top:10px">${esc(tr("liveReviewOnly"))}</p>
        <p class="small">${esc(tr("paperBalance"))}: ${Object.entries(loadPaper().balances)
          .map(([s, v]) => `${fmtAmount(v, 4)} ${s}`).join(" · ") || "—"}</p>
      </div>
    </div>
  </div>`;
}

function manualTrade(action) {
  const pair = TRADE_PAIRS.find((p) => p.symbol === trade.pair);
  const amountUsd = Number(document.getElementById("trade-amount")?.value) || 0;
  trade.amountUsd = String(amountUsd);
  const proposal = buildTradeProposal({
    action, coin: pair.base, amountUsd,
    priceUsd: trade.ticker?.last, settings: agentSettings,
  });
  confirmProposal(proposal);
}

function confirmProposal(proposal) {
  const ok = window.confirm(
    `${tr("confirmTradeTitle")}\n${tr("confirmTradeBody", {
      action: tr(proposal.action), coin: proposal.coin,
      amount: proposal.amountUsd, withCoin: proposal.withCoin,
    })}`);
  if (!ok) { notice = tr("aiRejected"); render(); return; }
  if (agentSettings.paperMode) {
    savePaper(applyPaperTrade(loadPaper(), proposal));
    notice = tr("paperDone");
  } else {
    notice = tr("liveReviewOnly");
  }
  render();
}

/* ---------------- AI Wallet chat ---------------- */

async function analysisFor(symbol) {
  const pair = TRADE_PAIRS.find((p) => p.base === symbol);
  if (!pair) {
    const spot = await fetchPrices().catch(() => ({}));
    return tokenAnalysis(symbol, { price: spot[symbol] || null, settings: custom.agent });
  }
  const { candles, ticker } = (await marketApi.candles(pair.symbol, "1h")).data;
  return tokenAnalysis(symbol, { candles, ticker, settings: custom.agent });
}

function analysisCardHtml(a) {
  const stat = (label, value) =>
    `<div class="stat"><span>${esc(label)}</span><b>${esc(value)}</b></div>`;
  return `<div><b>${esc(a.symbol)}</b> · ${esc(a.name)}
    ${a.signal ? `· <b class="${a.signal === "buy" ? "pos" : a.signal === "sell" ? "neg" : ""}">${esc(tr(a.signal))}</b>` : ""}
    <div class="analysis-grid">
      ${stat("Price", a.priceUsd != null ? formatUsd(a.priceUsd) : "—")}
      ${stat("24h", a.change24h != null ? `${a.change24h >= 0 ? "+" : ""}${a.change24h.toFixed(2)}%` : "—")}
      ${stat("RSI", a.rsi != null ? a.rsi.toFixed(0) : "—")}
      ${stat(tr("trend"), a.trend ? tr(a.trend === "up" ? "trendUpShort" : "trendDownShort") : "—")}
      ${stat(tr("riskScore"), `${a.risk.score}/100 ${tr("risk_" + a.risk.label)}`)}
    </div>
    ${a.stable ? `<div class="small muted">${esc(tr("aiStableNote"))}</div>` : ""}
    ${a.reasons?.length ? `<ul class="small" style="margin:4px 0;padding-inline-start:18px">
      ${a.reasons.map((r) => `<li>${esc(tr(REASON_KEYS[r] || r))}</li>`).join("")}</ul>` : ""}
  </div>`;
}

async function askAgent(text) {
  const parsed = parseIntent(text);
  chat.messages.push({ role: "user", html: esc(text) });
  chat.busy = true; render();
  let html = "";
  try {
    if (parsed.intent === "analyze" && parsed.coin) {
      const a = await analysisFor(parsed.coin);
      html = `${esc(tr("aiAnalysisIntro", { coin: parsed.coin }))}${analysisCardHtml(a)}`;
    } else if (parsed.intent === "mood" || parsed.intent === "opportunities") {
      const analyses = await Promise.all(["BTC", "ETH", "SOL", "BNB"].map(analysisFor));
      if (parsed.intent === "mood") {
        const mood = marketMood(analyses);
        html = mood
          ? `<b>${esc(tr("aiMoodIntro"))}</b> ${esc(tr("mood_" + mood.label))} (${mood.score}/100)<br>
             ${esc(tr("aiMoodBody", { avg: mood.avgChange.toFixed(2) + "%", up: mood.up, total: mood.total, trendUp: mood.trendUp }))}`
          : esc(tr("aiDataUnavailable"));
      } else {
        const opps = findOpportunities(analyses,
          { ...agentSettings, riskCap: riskCap(custom) });
        html = `<b>${esc(opps.length ? tr("aiOppIntro") : tr("aiOppNone"))}</b>` +
          (opps.length ? opps : analyses).map(analysisCardHtml).join("");
      }
    } else if (parsed.intent === "portfolio") {
      const spot = await fetchPrices().catch(() => prices);
      const holdings = [...CRYPTO_ASSETS, ...STABLE_ASSETS]
        .map((a) => ({ symbol: a.symbol, amount: balances[a.id]?.amount || 0 }));
      const pf = portfolioSummary(holdings, spot);
      html = pf.rows.length
        ? `<b>${esc(tr("aiPortfolioIntro"))}</b> ${formatUsd(pf.totalUsd)}` +
          pf.rows.map((r) => `<div class="row-between small"><span>${esc(r.symbol)} ${fmtAmount(r.amount)}</span>
            <b>${r.valueUsd != null ? formatUsd(r.valueUsd) : "—"}</b></div>`).join("") +
          pf.notes.map((n) => `<div class="small muted">${esc(tr("aiNote_" + n))}</div>`).join("")
        : esc(tr("aiPortfolioEmpty"));
    } else if (parsed.intent === "trade" && parsed.coin) {
      const a = await analysisFor(parsed.coin);
      const proposal = buildTradeProposal({
        action: parsed.action, coin: parsed.coin,
        amountUsd: parsed.amountUsd, priceUsd: a.priceUsd, settings: agentSettings,
      });
      html = `${esc(tr("aiProposalIntro"))}<br><b>${esc(tr(proposal.action))} ${esc(proposal.coin)}</b>
        · $${proposal.amountUsd} ${esc(proposal.withCoin)}
        ${proposal.wasCapped ? `<br>${esc(tr("aiCapped", { requested: proposal.requestedUsd, cap: proposal.amountUsd }))}` : ""}
        <br>${esc(tr("estReceive", { amount: fmtAmount(proposal.estReceive, 6), coin: proposal.action === "buy" ? proposal.coin : proposal.withCoin }))}
        <div class="row" style="margin-top:10px">
          <button class="btn btn-sm" data-confirm-proposal='${esc(JSON.stringify(proposal))}'>${esc(tr("confirmTrade"))}</button>
          <button class="btn btn-light btn-sm" data-reject-proposal>${esc(tr("rejectTrade"))}</button>
        </div>`;
    } else if (parsed.intent === "help") html = esc(tr("aiHelp"));
    else html = esc(tr("aiUnknown"));
  } catch {
    html = esc(tr("aiDataUnavailable"));
  }
  chat.messages.push({ role: "ai", html });
  chat.busy = false;
  if (view === "agent") render();
}

function viewAgent() {
  if (!chat.messages.length) {
    chat.messages.push({ role: "ai", html: esc(tr("aiGreeting")) });
  }
  const paper = loadPaper();
  return `<div class="agent-grid">
    <div class="card">
      <div class="row-between"><h2>${esc(tr("agentTitle"))}</h2>
        <span class="chip">${esc(tr("aiOpenSource"))}</span></div>
      <p class="muted small">${esc(tr("agentSub"))}</p>
      <div class="pill-row" style="margin:12px 0">
        ${QUICK_ACTIONS.map((q) => `<button class="pill" data-quick="${q.id}">${esc(tr("quick_" + q.id.replace(/-/g, "_")))}</button>`).join("")}
      </div>
      <div class="chat-log" id="chat-log">
        ${chat.messages.map((m) => `<div class="msg ${m.role === "user" ? "msg-user" : "msg-ai"}">${m.html}</div>`).join("")}
        ${chat.busy ? `<div class="msg msg-ai">${esc(tr("aiThinking"))}</div>` : ""}
      </div>
      <form class="chat-input" id="chat-form">
        <input id="chat-text" placeholder="${esc(tr("aiPlaceholder"))}" autocomplete="off">
        <button class="btn" type="submit">${esc(tr("aiAsk"))}</button>
      </form>
      <p class="tiny muted" style="margin-top:10px">${esc(tr("aiHonestNote"))} ${esc(tr("aiScamWarn"))}</p>
    </div>
    <div>
      <div class="card">
        <h3>${esc(tr("aiYourAgent"))}</h3>
        <p class="muted small">${esc(tr("aiYourAgentBody"))}</p>
        <div class="field"><label>${esc(tr("strategy"))}</label>
          <select id="agent-strategy">${Object.keys(STRATEGIES).map((s) =>
            `<option value="${s}" ${agentSettings.strategy === s ? "selected" : ""}>${esc(tr(s))}</option>`).join("")}</select></div>
        <div class="field"><label>${esc(tr("maxPerTrade"))}</label>
          <input id="agent-max-trade" type="number" min="1" value="${agentSettings.maxPerTradeUsd}"></div>
        <div class="field"><label>${esc(tr("maxDaily"))}</label>
          <input id="agent-max-daily" type="number" min="1" value="${agentSettings.maxDailyUsd}"></div>
        <label class="check-row"><input type="checkbox" id="agent-paper" ${agentSettings.paperMode ? "checked" : ""}>
          <span>${esc(tr("paperMode"))}</span></label>
        <div class="field"><label>${esc(tr("allowedCoins"))}</label>
          <div class="pill-row">${AGENT_COINS.map((c) =>
            `<button class="pill ${agentSettings.allowed.includes(c.symbol) ? "active" : ""}"
              data-allowed="${c.symbol}">${c.symbol}</button>`).join("")}</div></div>
        <button class="btn btn-block" data-action="analyze-prices">${esc(tr("analyze"))}</button>
        <div class="notice" style="margin-top:12px">${esc(tr("agentRisk"))}</div>
      </div>
      <div class="card">
        <h3>${esc(tr("proposals"))}</h3>
        ${proposals.length ? proposals.map((p) => `<div class="switch-row">
          <span><b class="${p.action === "buy" ? "pos" : p.action === "sell" ? "neg" : ""}">
            ${esc(tr(p.action))} ${esc(p.coin)}</b>
            <div class="tiny muted">${esc(tr(
              p.reason === "dip" ? "reasonDip" : p.reason === "rise" ? "reasonRise" : "reasonHold",
              { coin: p.coin, change: Math.abs(p.change24h).toFixed(2), strategy: tr(agentSettings.strategy) }))}</div></span>
          ${p.action !== "hold"
            ? `<button class="btn btn-sm" data-confirm-proposal='${esc(JSON.stringify(p))}'>${esc(tr("confirmTrade"))}</button>` : ""}
        </div>`).join("") : `<p class="muted small">${esc(tr("noProposals"))}</p>`}
        <p class="small" style="margin-top:12px">${esc(tr("paperBalance"))}:
          ${Object.entries(paper.balances).map(([s, v]) => `${fmtAmount(v, 4)} ${s}`).join(" · ")}</p>
        ${paper.history.length ? `<h3>${esc(tr("agentHistory"))}</h3>` +
          paper.history.slice(0, 8).map((h) => `<div class="switch-row small">
            <span>${esc(tr(h.action))} ${esc(h.coin)}</span><span>$${h.amountUsd}</span></div>`).join("") : ""}
      </div>
    </div>
  </div>`;
}

function viewSearch() {
  const coins = [...CRYPTO_ASSETS, ...STABLE_ASSETS,
    { id: "doge", symbol: "DOGE", name: "Dogecoin", color: "#c2a633", letter: "D" },
    { id: "xrp", symbol: "XRP", name: "XRP", color: "#374151", letter: "X" }];
  return `<div class="narrow"><div class="card">
    <h2>${esc(tr("search"))}</h2>
    <div class="field"><input id="coin-search" placeholder="${esc(tr("searchCoins"))}" autocomplete="off"></div>
    <div id="coin-results">${coins.map((a) => `
      <button class="asset-row" data-search-coin="${esc(a.symbol)}" data-name="${esc((a.name + " " + a.symbol).toLowerCase())}">
        ${coinIcon(a)}<span class="asset-main"><span class="asset-name">${esc(a.name)}</span>
        <div class="asset-sub">${esc(a.symbol)}</div></span>
        <span class="asset-val"><div class="asset-amt price-live" data-live-price="${esc(a.symbol)}">${prices[a.symbol] ? formatUsd(prices[a.symbol].usd) : "—"}</div></span>
      </button>`).join("")}</div>
  </div></div>`;
}

/* ---------------- settings ---------------- */

function securityCenterSection() {
  const { score, items } = securityScore({
    backupConfirmed: security.backupConfirmed,
    autoLockMinutes: security.autoLockMinutes,
    passwordScore,
  });
  const label = {
    vaultEncryption: "sec_vaultEncryption", freshAddresses: "sec_freshAddresses",
    autoLockLeave: "sec_autoLockLeave", idleAutoLock: "sec_idleAutoLock",
    backupConfirmed: "sec_backupConfirmed", strongPassword: "sec_strongPassword",
  };
  return `<div class="card">
    <h3>${esc(tr("securityCenter"))}</h3>
    <p class="muted small">${esc(tr("securityCenterBody"))}</p>
    <div class="row-between"><b>${esc(tr("securityScore"))}</b><b>${score}/100</b></div>
    <div class="score-bar"><div class="score-fill" style="width:${score}%"></div></div>
    ${items.map((i) => `<div class="check-row">
      <span aria-hidden="true">${i.ok ? "Yes" : "No"}</span>
      <span>${esc(tr(label[i.id]))}${i.unknown ? ` <span class="muted">(${esc(tr("sec_unknown"))})</span>` : ""}</span>
    </div>`).join("")}
    <div class="field" style="margin-top:10px"><label>${esc(tr("idleAutoLock"))}</label>
      <select id="idle-minutes">${AUTO_LOCK_CHOICES.map((m) =>
        `<option value="${m}" ${security.autoLockMinutes === m ? "selected" : ""}>
          ${m === 0 ? esc(tr("idleOff")) : esc(tr("idleMinutes", { n: m }))}</option>`).join("")}
      </select></div>
    <label class="check-row"><input type="checkbox" id="backup-confirmed"
      ${security.backupConfirmed ? "checked" : ""}>
      <span>${esc(tr("backupConfirmCheck"))}</span></label>
    <p class="tiny muted">${esc(tr("quantumNote"))}</p>
    <p class="tiny muted">${esc(tr("aiScamWarn"))}</p>
  </div>`;
}

function viewSettings() {
  const photo = loadAvatar();
  return `<h1 style="margin-bottom:16px">${esc(tr("settings"))}</h1>
  <div class="settings-grid">
    <div class="card">
      <div class="row">
        <button class="avatar logo-btn" data-logo-settings aria-label="${esc(tr("openSettings"))}">${avatarHtml()}</button>
        <div><b>${esc(tr("profilePhoto"))}</b>
          <div class="tiny muted mono">${mnemonic ? esc(shortAddr(primaryEvmAddress())) : ""}</div></div>
      </div>
      <p class="muted small" style="margin-top:10px">${esc(tr("profilePhotoBody"))}</p>
      <label class="btn btn-light btn-sm" for="avatar-file">${esc(tr(photo ? "changePhoto" : "uploadPhoto"))}</label>
      <input id="avatar-file" type="file" accept="image/*" hidden>
      ${photo ? `<button class="btn btn-light btn-sm" id="avatar-remove">${esc(tr("removePhoto"))}</button>` : ""}
      <div class="field" style="margin-top:16px"><label>${esc(tr("language"))}</label>
        <select id="language-settings">${LANGUAGES.map((l) =>
          `<option value="${l.code}" ${l.code === lang ? "selected" : ""}>${esc(l.name)}</option>`).join("")}
        </select></div>
      <p class="small"><button class="btn btn-light btn-sm" data-nav="addresses">${esc(tr("viewAddresses"))}</button></p>
      <p class="tiny muted">${esc(tr("donate"))}: ${["evm", "btc", "sol"].some((c) => isDonationAddressConfigured(c))
        ? ["evm", "btc", "sol"].filter((c) => donationAddressFor(c))
            .map((c) => `${c.toUpperCase()} ${esc(donationAddressFor(c))}`).join(" · ")
        : esc(tr("donateNotOpen"))}</p>
    </div>

    <div class="card">
      <h3>${esc(tr("customize"))}</h3>
      <p class="muted small">${esc(tr("customizeBody"))}</p>
      <div class="field"><label>${esc(tr("accentColor"))}</label>
        <div class="row">${Object.entries(ACCENTS).map(([name, a]) =>
          `<button class="accent-dot ${custom.accent === name ? "active" : ""}"
            data-accent="${name}" style="background:${a.accent}" aria-label="${name}"></button>`).join("")}
        </div></div>
      <label class="check-row"><input type="checkbox" id="show-stablecoins"
        ${custom.homeShow.stablecoins ? "checked" : ""}><span>${esc(tr("showStablecoins"))}</span></label>
      <label class="check-row"><input type="checkbox" id="show-crypto"
        ${custom.homeShow.crypto ? "checked" : ""}><span>${esc(tr("showCrypto"))}</span></label>
      <button class="btn btn-light btn-sm" data-action="swap-sections">${esc(tr("sectionOrder"))}</button>
      <div class="field" style="margin-top:12px"><label>${esc(tr("watchlist"))}</label>
        <div class="pill-row">${WATCHLIST_COINS.map((s) =>
          `<button class="pill ${custom.watchlist.includes(s) ? "active" : ""}"
            data-watch-toggle="${s}">${s}</button>`).join("")}</div></div>
      <h3 style="margin-top:16px">${esc(tr("agentParams"))}</h3>
      <div class="field"><label>${esc(tr("rsiOversold"))}</label>
        <input id="custom-rsi-low" type="number" min="5" max="49" value="${custom.agent.rsiOversold}"></div>
      <div class="field"><label>${esc(tr("rsiOverbought"))}</label>
        <input id="custom-rsi-high" type="number" min="51" max="95" value="${custom.agent.rsiOverbought}"></div>
      <div class="field"><label>${esc(tr("maPeriod"))}</label>
        <input id="custom-ma" type="number" min="5" max="100" value="${custom.agent.maPeriod}"></div>
      <div class="field"><label>${esc(tr("riskTolerance"))}</label>
        <select id="custom-risk">${["cautious", "balanced", "bold"].map((r) =>
          `<option value="${r}" ${custom.agent.riskTolerance === r ? "selected" : ""}>${esc(tr("riskTol_" + r))}</option>`).join("")}
        </select></div>
      <h3 style="margin-top:16px">${esc(tr("exportImport"))}</h3>
      <p class="muted small">${esc(tr("exportImportBody"))}</p>
      <div class="row">
        <button class="btn btn-light btn-sm" data-action="export-settings">${esc(tr("exportSettings"))}</button>
        <label class="btn btn-light btn-sm" for="import-settings-file">${esc(tr("importSettings"))}</label>
        <input id="import-settings-file" type="file" accept="application/json" hidden>
        <button class="btn btn-light btn-sm" data-action="reset-custom">${esc(tr("resetCustom"))}</button>
      </div>
    </div>

    ${securityCenterSection()}

    <div class="card">
      <h3>${esc(tr("security"))}</h3>
      <p class="muted small">${esc(tr("autoLockExplain"))}</p>
      ${mnemonic ? `
      <h3 style="margin-top:14px">${esc(tr("changePassword"))}</h3>
      <div class="field"><label>${esc(tr("currentPassword"))}</label>
        <input id="pw-current" type="password" autocomplete="current-password"></div>
      <div class="field"><label>${esc(tr("newPassword"))}</label>
        <input id="pw-next" type="password" autocomplete="new-password"></div>
      <div id="pw-strength"></div>
      <button class="btn btn-light btn-sm" data-action="change-password">${esc(tr("changePassword"))}</button>
      <h3 style="margin-top:18px">${esc(tr("backupSeed"))}</h3>
      <p class="muted small">${esc(tr("backupSeedBody"))}</p>
      ${settingsSeedShown
        ? `<div class="seed-grid">${settingsSeed.split(" ").map((w, i) =>
            `<div class="seed-word"><b>${i + 1}</b>${esc(w)}</div>`).join("")}</div>
           <button class="btn btn-light btn-sm" data-action="hide-seed">${esc(tr("hideSeed"))}</button>`
        : `<div class="field"><label>${esc(tr("enterPasswordToShow"))}</label>
             <input id="pw-show-seed" type="password" autocomplete="current-password"></div>
           <button class="btn btn-light btn-sm" data-action="show-seed">${esc(tr("showSeed"))}</button>`}
      ` : `<p class="muted small">${esc(tr("unlockForSecurity"))}</p>`}
    </div>

    <div class="card">
      <h3>${esc(tr("networksInfo"))}</h3>
      <p class="muted small">${esc(tr("networksInfoBody"))}</p>
      ${[...NETWORKS.map((n) => n.name), btcNetwork().name, solNetwork().name]
        .map((name) => `<div class="switch-row small"><span>${esc(name)}</span>
          <span class="chip">Mainnet</span></div>`).join("")}
      <h3 style="margin-top:16px">${esc(tr("privacy"))}</h3>
      <p class="muted small">${esc(tr("privacyNotes"))}</p>
      <p class="tiny muted">${esc(tr("privacyFooter"))}</p>
    </div>

    <div class="card">
      <h3>${esc(tr("apiDocs"))}</h3>
      <p class="muted small">${esc(tr("apiDocsBody"))}</p>
      ${["GET /v1/health", "GET /v1/pairs",
        "GET /v1/candles?symbol=BTCUSDT&interval=15m&limit=120",
        "GET /v1/ticker?symbol=BTCUSDT", "GET /v1/prices",
        "GET /v1/analysis?symbol=BTCUSDT&interval=15m"]
        .map((e) => `<div class="api-endpoint mono">${esc(e)}</div>`).join("")}
      <p class="tiny muted" style="margin-top:10px">${esc(tr("apiDocsRun"))}</p>
    </div>

    <div class="card">
      <h3>${esc(tr("about"))}</h3>
      <p class="muted small">${esc(tr("aboutBody"))}</p>
      <p class="small">${esc(tr("version"))} 0.1.0 · MIT</p>
      <div class="notice"><b>${esc(tr("unauditedTitle"))}</b> ${esc(tr("unauditedBody"))}</div>
      <button class="logo-btn" data-logo-settings aria-label="${esc(tr("openSettings"))}">${logoHtml(56)}</button>
    </div>
  </div>`;
}

/* ---------------- events ---------------- */

function fail(err) { error = err?.message || String(err); render(); }

async function handleAction(action, el) {
  error = ""; notice = "";
  if (action === "create") {
    pendingMnemonic = createMnemonic(); seedConfirmed = false; go("create");
  } else if (action === "save-created") {
    if (!document.getElementById("seed-check")?.checked) {
      throw new Error(tr("writtenCheck"));
    }
    await saveNewWallet(pendingMnemonic,
      document.getElementById("pw1").value, document.getElementById("pw2").value);
  } else if (action === "save-imported") {
    const phrase = document.getElementById("import-seed").value.trim().toLowerCase();
    if (!isValidMnemonic(phrase)) throw new Error("Invalid seed phrase. Check every word and order.");
    await saveNewWallet(phrase,
      document.getElementById("pw1").value, document.getElementById("pw2").value);
  } else if (action === "unlock") {
    const wait = lockoutRemainingMs();
    if (wait > 0) throw new Error(tr("lockoutWait", { seconds: Math.ceil(wait / 1000) }));
    const pw = document.getElementById("unlock-pw").value;
    try {
      mnemonic = await decryptVault(loadVault(), pw);
    } catch (err) {
      recordFailedAttempt();
      throw err;
    }
    clearAttempts();
    passwordScore = passwordStrength(pw).score;
    go("home");
    loadHomeData();
  } else if (action === "open-receive") {
    sheet = "receive-network"; render();
  } else if (action === "open-send") {
    sheet = "send-asset"; render();
  } else if (action === "copy-receive") {
    await navigator.clipboard.writeText(receiveSel.address);
    notice = tr("copied"); render();
  } else if (action === "refresh") {
    balances = {}; render(); loadHomeData();
  } else if (action === "add-token") {
    const address = document.getElementById("custom-token").value.trim();
    if (!address) return;
    const network = evmNetwork();
    const token = await fetchErc20Metadata(network, address);
    saveCustomToken(network.id, token);
    notice = `${token.symbol} added.`;
    await loadTokenPanel(); render();
  } else if (action === "review-send") {
    await reviewSend();
  } else if (action === "sign-send") {
    await signSend();
  } else if (action === "retry-chart") {
    trade.candles = []; startTrade();
  } else if (action === "analyze-prices") {
    proposals = analyze(await fetchPrices(), agentSettings);
    render();
  } else if (action === "change-password") {
    const current = document.getElementById("pw-current").value;
    const next = document.getElementById("pw-next").value;
    await decryptVault(loadVault(), current); // verify current password
    if (next.length < 8) throw new Error(tr("newPassword"));
    saveVault(await encryptVault(mnemonic, next));
    passwordScore = passwordStrength(next).score;
    notice = tr("passwordChanged"); render();
  } else if (action === "show-seed") {
    const pw = document.getElementById("pw-show-seed").value;
    settingsSeed = await decryptVault(loadVault(), pw);
    settingsSeedShown = true; render();
  } else if (action === "hide-seed") {
    settingsSeedShown = false; settingsSeed = ""; render();
  } else if (action === "swap-sections") {
    custom = saveCustom({ ...custom, homeOrder: [...custom.homeOrder].reverse() });
    render();
  } else if (action === "export-settings") {
    const blob = new Blob([exportSettings({ custom, agent: agentSettings, language: lang })],
      { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "os-wallet-settings.json";
    a.click();
    URL.revokeObjectURL(a.href);
  } else if (action === "reset-custom") {
    custom = saveCustom(defaultCustom());
    notice = tr("resetDone"); render();
  }
}

document.addEventListener("click", async (event) => {
  const el = event.target.closest(
    "[data-nav],[data-action],[data-logo-settings],[data-receive-net],[data-send-asset]," +
    "[data-pair],[data-tf],[data-key],[data-crypto],[data-watch],[data-watch-toggle]," +
    "[data-accent],[data-allowed],[data-quick],[data-confirm-proposal]," +
    "[data-reject-proposal],[data-manual-trade],[data-copy],[data-search-coin]," +
    "#toggle-hide,#avatar-remove");
  if (event.target.classList?.contains("sheet-backdrop")) { sheet = null; render(); return; }
  if (!el) return;
  try {
    if (el.dataset.logoSettings !== undefined && el.hasAttribute("data-logo-settings")) {
      openSettings();
    } else if (el.dataset.nav) {
      const next = el.dataset.nav;
      if (!mnemonic && !["welcome", "import", "unlock"].includes(next)) return;
      go(next);
      if (next === "home") loadHomeData();
      if (next === "trade") startTrade();
    } else if (el.dataset.action) {
      await handleAction(el.dataset.action, el);
    } else if (el.dataset.receiveNet) {
      const [chain, id] = el.dataset.receiveNet.split(":");
      openReceive(chain, id);
    } else if (el.dataset.sendAsset !== undefined && el.hasAttribute("data-send-asset")) {
      sendSel = sendOptions()[Number(el.dataset.sendAsset)];
      go("send");
    } else if (el.dataset.pair) {
      trade.pair = el.dataset.pair; trade.candles = []; trade.hover = -1;
      render(); loadTrade();
    } else if (el.dataset.tf) {
      trade.tf = el.dataset.tf; trade.candles = []; trade.hover = -1;
      render(); loadTrade();
    } else if (el.dataset.key) {
      const k = el.dataset.key;
      if (k === "Del") sendAmount = sendAmount.slice(0, -1);
      else if (k === "." && sendAmount.includes(".")) { /* one dot only */ }
      else if (sendAmount.replace(".", "").length < 18) sendAmount += k;
      const big = document.querySelector(".amount-big");
      if (big) big.textContent = sendAmount || "0";
    } else if (el.dataset.crypto) {
      const asset = [...CRYPTO_ASSETS, ...STABLE_ASSETS]
        .find((a) => a.id === el.dataset.crypto);
      const pair = TRADE_PAIRS.find((p) => p.base === asset?.symbol);
      if (pair) { trade.pair = pair.symbol; trade.candles = []; }
      go("trade"); startTrade();
    } else if (el.dataset.watch) {
      const pair = TRADE_PAIRS.find((p) => p.base === el.dataset.watch);
      if (pair) { trade.pair = pair.symbol; trade.candles = []; }
      go("trade"); startTrade();
    } else if (el.dataset.searchCoin) {
      const pair = TRADE_PAIRS.find((p) => p.base === el.dataset.searchCoin);
      if (pair) { trade.pair = pair.symbol; trade.candles = []; go("trade"); startTrade(); }
      else { go("agent"); askAgent(`Analyze ${el.dataset.searchCoin}`); }
    } else if (el.dataset.watchToggle) {
      const s = el.dataset.watchToggle;
      const watchlist = custom.watchlist.includes(s)
        ? custom.watchlist.filter((x) => x !== s) : [...custom.watchlist, s];
      custom = saveCustom({ ...custom, watchlist });
      render();
    } else if (el.dataset.accent) {
      custom = saveCustom({ ...custom, accent: el.dataset.accent });
      render();
    } else if (el.dataset.allowed) {
      const s = el.dataset.allowed;
      const allowed = agentSettings.allowed.includes(s)
        ? agentSettings.allowed.filter((x) => x !== s)
        : [...agentSettings.allowed, s];
      agentSettings = saveAgentSettings({ ...agentSettings, allowed });
      render();
    } else if (el.dataset.quick) {
      const q = QUICK_ACTIONS.find((x) => x.id === el.dataset.quick);
      const text = q.intent === "analyze" ? `Analyze ${q.coin}`
        : q.intent === "mood" ? "Market mood"
        : q.intent === "portfolio" ? "My portfolio" : "Find opportunities";
      await askAgent(text);
    } else if (el.dataset.confirmProposal) {
      confirmProposal(JSON.parse(el.dataset.confirmProposal));
    } else if (el.hasAttribute("data-reject-proposal")) {
      notice = tr("aiRejected"); render();
    } else if (el.dataset.manualTrade) {
      manualTrade(el.dataset.manualTrade);
    } else if (el.dataset.copy) {
      await navigator.clipboard.writeText(el.dataset.copy);
      notice = tr("copied"); render();
    } else if (el.id === "toggle-hide") {
      hideBalance = !hideBalance; render();
    } else if (el.id === "avatar-remove") {
      removeAvatar(); notice = tr("photoRemoved"); render();
    }
  } catch (err) {
    fail(err);
  }
});

document.addEventListener("change", async (event) => {
  const el = event.target;
  try {
    if (el.id === "language" || el.id === "language-settings") {
      lang = saveLanguage(el.value); render();
    } else if (el.id === "token-network") {
      evmNetworkId = el.value; tokenRows = []; render(); await loadTokenPanel(); render();
    } else if (el.id === "avatar-file" && el.files?.[0]) {
      const file = el.files[0];
      saveAvatar(await avatarDataUrlFromFile(file));
      notice = tr("photoSaved"); render();
    } else if (el.id === "import-settings-file" && el.files?.[0]) {
      const imported = importSettings(await el.files[0].text());
      custom = saveCustom(imported.custom);
      if (imported.agent) agentSettings = saveAgentSettings(imported.agent);
      lang = saveLanguage(imported.language);
      notice = tr("importDone"); render();
    } else if (el.id === "idle-minutes") {
      security = saveSecuritySettings({ ...security, autoLockMinutes: Number(el.value) });
      installIdle(); render();
    } else if (el.id === "backup-confirmed") {
      security = saveSecuritySettings({ ...security, backupConfirmed: el.checked });
      render();
    } else if (el.id === "show-stablecoins" || el.id === "show-crypto") {
      custom = saveCustom({ ...custom, homeShow: {
        ...custom.homeShow,
        [el.id === "show-stablecoins" ? "stablecoins" : "crypto"]: el.checked,
      } });
      render();
    } else if (el.id === "custom-rsi-low" || el.id === "custom-rsi-high"
        || el.id === "custom-ma" || el.id === "custom-risk") {
      custom = saveCustom({ ...custom, agent: { ...custom.agent,
        rsiOversold: Number(document.getElementById("custom-rsi-low").value),
        rsiOverbought: Number(document.getElementById("custom-rsi-high").value),
        maPeriod: Number(document.getElementById("custom-ma").value),
        riskTolerance: document.getElementById("custom-risk").value,
      } });
      render();
    } else if (["agent-strategy", "agent-max-trade", "agent-max-daily", "agent-paper"]
        .includes(el.id)) {
      agentSettings = saveAgentSettings({
        ...agentSettings,
        strategy: document.getElementById("agent-strategy").value,
        maxPerTradeUsd: Number(document.getElementById("agent-max-trade").value),
        maxDailyUsd: Number(document.getElementById("agent-max-daily").value),
        paperMode: document.getElementById("agent-paper").checked,
      });
      render();
    }
  } catch (err) {
    fail(err);
  }
});

document.addEventListener("input", (event) => {
  const el = event.target;
  if (el.id === "pw1" || el.id === "pw-next") {
    const box = document.getElementById("pw-strength");
    if (box) box.innerHTML = strengthHtml(el.value);
  }
  if (el.id === "send-recipient") sendRecipient = el.value;
  if (el.id === "trade-amount") trade.amountUsd = el.value;
  if (el.id === "coin-search") {
    const q = el.value.trim().toLowerCase();
    document.querySelectorAll("[data-search-coin]").forEach((row) => {
      row.style.display = !q || row.dataset.name.includes(q) ? "" : "none";
    });
  }
});

document.addEventListener("submit", (event) => {
  if (event.target.id === "chat-form") {
    event.preventDefault();
    const input = document.getElementById("chat-text");
    const text = input.value.trim();
    if (text) askAgent(text);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && view === "unlock") {
    handleAction("unlock").catch(fail);
  }
});

function afterRender() {
  if (view === "receive" && receiveSel) {
    const canvas = document.getElementById("receive-qr");
    if (canvas) QRCode.toCanvas(canvas, receiveSel.address, { width: 280, margin: 1 })
      .catch(() => {});
  }
  if (view === "trade") {
    drawChart();
    const canvas = document.getElementById("trade-chart");
    if (canvas && !canvas.dataset.bound) {
      canvas.dataset.bound = "1";
      const move = (clientX) => {
        const rect = canvas.getBoundingClientRect();
        const plotW = rect.width - 64;
        const i = Math.floor(((clientX - rect.left) / plotW) * trade.candles.length);
        trade.hover = Math.max(0, Math.min(trade.candles.length - 1, i));
        drawChart();
      };
      canvas.addEventListener("mousemove", (e) => move(e.clientX));
      canvas.addEventListener("touchmove", (e) => move(e.touches[0].clientX), { passive: true });
      canvas.addEventListener("mouseleave", () => { trade.hover = -1; drawChart(); });
    }
  }
  if (view === "agent") {
    const log = document.getElementById("chat-log");
    if (log) log.scrollTop = log.scrollHeight;
  }
  if (mnemonic && ["home", "trade", "agent", "search"].includes(view)) {
    if (!priceTimer && !priceStreamStop) startPriceTicker();
  } else stopPriceTicker();
}
window.addEventListener("resize", () => { if (view === "trade") drawChart(); });

/* ---------------- boot ---------------- */

function installIdle() {
  idleStop?.();
  idleStop = installIdleAutoLock({
    minutes: security.autoLockMinutes,
    onLock: () => { if (mnemonic) lockWallet(); },
  });
}
installAutoLock({ onLock: lockWallet });
installIdle();
view = hasVault() ? "unlock" : "welcome";
render();
