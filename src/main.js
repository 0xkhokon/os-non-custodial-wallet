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

const LOGO_SVG = `<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="13" fill="#0e7a4f"/><circle cx="25" cy="25" r="11.5" fill="none" stroke="#fff" stroke-width="5.5"/><path d="M33 33 L49 49 M43 43 L43 51 M49 49 L41 49" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="square"/></svg>`;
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
