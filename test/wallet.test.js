import { test } from "node:test";
import assert from "node:assert/strict";
import { encryptVault, decryptVault } from "../src/vault.js";
import { NETWORKS, walletFromMnemonic, isValidMnemonic, createMnemonic } from "../src/wallet.js";
import {
  BTC_NETWORKS, btcAccountFromMnemonic, selectUtxos, buildBtcTransaction,
  SOL_NETWORKS, solKeypairFromMnemonic,
} from "../src/chains.js";
import {
  freshRotationState, currentIndex, generateNextIndex, openReceiveIndex, shownIndices, scanIndices, GAP_LIMIT,
} from "../src/rotation.js";
import {
  WALLET_FEE_USD, FOUNDATION_ADDRESSES,
  donationAddressFor, isDonationAddressConfigured,
} from "../src/foundation.js";
import { readFileSync, existsSync } from "node:fs";
import {
  LANGUAGES, TRANSLATIONS, t, loadLanguage, saveLanguage, isRtlLanguage,
  DEFAULT_LANGUAGE,
} from "../src/i18n.js";
import { shouldAutoLock, installAutoLock, AUTO_LOCK_EVENTS } from "../src/autolock.js";

// Well-known public throwaway test mnemonics — never send funds to these.
const HARDHAT = "test test test test test test test test test test test junk";
const ABANDON = "abandon ".repeat(11) + "about";

test("vault encrypt/decrypt round-trip", async () => {
  const vault = await encryptVault(ABANDON, "correct horse battery");
  assert.equal(vault.cipher, "AES-GCM-256");
  assert.ok(!JSON.stringify(vault).includes("abandon"), "ciphertext must not contain the mnemonic");
  assert.equal(await decryptVault(vault, "correct horse battery"), ABANDON);
});

test("vault rejects wrong password cleanly", async () => {
  const vault = await encryptVault(ABANDON, "correct horse battery");
  await assert.rejects(() => decryptVault(vault, "wrong password"), /Wrong password/);
});

test("vault rejects short passwords", async () => {
  await assert.rejects(() => encryptVault(ABANDON, "short"), /at least 8/);
});

test("EVM derivation matches known test vectors, index 0/1/2 differ", () => {
  assert.equal(
    walletFromMnemonic(HARDHAT, 0).address,
    "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266"
  );
  assert.equal(walletFromMnemonic(ABANDON, 0).address, "0x9858EfFD232B4033E47d90003D41EC34EcaEda94");
  assert.equal(walletFromMnemonic(ABANDON, 1).address, "0x6Fac4D18c912343BF86fa7049364Dd4E424Ab9C0");
  assert.equal(walletFromMnemonic(ABANDON, 2).address, "0xb6716976A3ebe8D39aCEB04372f22Ff8e6802D7A");
});

test("mnemonic validation", () => {
  assert.equal(isValidMnemonic(ABANDON), true);
  assert.equal(isValidMnemonic("abandon abandon abandon"), false);
  assert.equal(isValidMnemonic("not a real seed phrase at all nope nope nope"), false);
});

test("BTC BIP84 derivation matches known vectors, index 0/1/2 differ", () => {
  const mainnet = BTC_NETWORKS.find((n) => n.id === "btc-mainnet");
  // Official BIP84 test vector (abandon…about, m/84'/0'/0'/0/0).
  assert.equal(btcAccountFromMnemonic(ABANDON, mainnet, 0).address,
    "bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu");
  assert.equal(btcAccountFromMnemonic(ABANDON, mainnet, 1).address,
    "bc1qnjg0jd8228aq7egyzacy8cys3knf9xvrerkf9g");
  assert.equal(btcAccountFromMnemonic(ABANDON, mainnet, 2).address,
    "bc1qp59yckz4ae5c4efgw2s5wfyvrz0ala7rgvuz8z");
});

test("Solana derivation matches known vector, index 0/1/2 differ", () => {
  // abandon…about at m/44'/501'/0'/0' (SLIP-0010 ed25519).
  assert.equal(solKeypairFromMnemonic(ABANDON, 0).publicKey.toBase58(),
    "HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk");
  assert.equal(solKeypairFromMnemonic(ABANDON, 1).publicKey.toBase58(),
    "Hh8QwFUA6MtVu1qAoq12ucvFHNwCcVTV7hpWjeY1Hztb");
  assert.equal(solKeypairFromMnemonic(ABANDON, 2).publicKey.toBase58(),
    "7WktogJEd2wQ9eH2oWusmcoFTgeYi6rS632UviTBJ2jm");
});

test("rotation increments monotonically and never repeats", () => {
  const state = freshRotationState();
  assert.equal(currentIndex(state, "evm"), 0);
  assert.deepEqual(shownIndices(state, "evm"), [0]);
  assert.equal(generateNextIndex(state, "evm"), 1);
  assert.equal(generateNextIndex(state, "evm"), 2);
  assert.equal(currentIndex(state, "evm"), 2);
  assert.deepEqual(shownIndices(state, "evm"), [0, 1, 2]);
  // Other chains are unaffected.
  assert.equal(currentIndex(state, "sol"), 0);
  // Gap-limit scan covers shown + lookahead.
  assert.equal(scanIndices(state, "evm").length, 3 + GAP_LIMIT);
});

test("BTC UTXO selection covers amount + fee, rejects insufficient", () => {
  const utxos = [
    { txid: "aa".repeat(32), vout: 0, value: 50000 },
    { txid: "bb".repeat(32), vout: 1, value: 80000 },
  ];
  const sel = selectUtxos(utxos, 100000n, 2);
  assert.equal(sel.selected.length, 2);
  assert.ok(sel.total >= 100000n + sel.fee);
  assert.throws(() => selectUtxos(utxos, 200000n, 2), /Insufficient/);
});

test("BTC transaction builds and signs across rotated addresses (offline)", () => {
  const mainnet = BTC_NETWORKS.find((n) => n.id === "btc-mainnet");
  const a0 = btcAccountFromMnemonic(ABANDON, mainnet, 0);
  const a1 = btcAccountFromMnemonic(ABANDON, mainnet, 1);
  const selected = [
    { txid: "11".repeat(32), vout: 0, value: 100000, account: a0 },
    { txid: "22".repeat(32), vout: 1, value: 100000, account: a1 },
  ];
  const built = buildBtcTransaction(mainnet, a1, selected, a0.address, 150000n, 40000n);
  assert.match(built.txid, /^[0-9a-f]{64}$/);
  assert.ok(built.hex.length > 200);
  assert.ok(built.vsize > 0);
  // Wrong-network recipient (a tb1… address) must be rejected on mainnet.
  assert.throws(
    () => buildBtcTransaction(mainnet, a0, selected,
      "tb1q6rz28mcfaxtmd6v789l9rrlrusdprr9pqcpvkl", 1000n, 0n)
  );
});

test("opening Receive twice gives two different addresses, +1 each time", () => {
  const state = freshRotationState();
  const mainnet = BTC_NETWORKS.find((n) => n.id === "btc-mainnet");
  const first = openReceiveIndex(state, "btc-mainnet");
  const second = openReceiveIndex(state, "btc-mainnet");
  const third = openReceiveIndex(state, "btc-mainnet");
  assert.deepEqual([first, second, third], [0, 1, 2]);
  const addrs = [first, second, third].map(
    (i) => btcAccountFromMnemonic(ABANDON, mainnet, i).address
  );
  assert.equal(new Set(addrs).size, 3, "no address repeats");
  // Previously generated addresses stay tracked for balance lookup.
  assert.deepEqual(shownIndices(state, "btc-mainnet"), [0, 1, 2]);
  assert.ok(scanIndices(state, "btc-mainnet").includes(0));
  // EVM/Solana rotate independently.
  assert.equal(openReceiveIndex(state, "evm"), 0);
  assert.equal(openReceiveIndex(state, "evm"), 1);
  assert.notEqual(
    walletFromMnemonic(ABANDON, 0).address,
    walletFromMnemonic(ABANDON, 1).address
  );
});

test("new wallets generate a valid 24-word mnemonic", () => {
  const phrase = createMnemonic();
  assert.equal(phrase.split(" ").length, 24);
  assert.equal(isValidMnemonic(phrase), true);
  // Derivations work unchanged from a 24-word seed.
  assert.match(walletFromMnemonic(phrase, 0).address, /^0x[0-9a-fA-F]{40}$/);
});

test("import accepts known 24-word and 12-word vectors, rejects bad checksum", () => {
  const vector24 = "abandon ".repeat(23) + "art"; // BIP39 all-zero 256-bit entropy
  assert.equal(vector24.split(" ").length, 24);
  assert.equal(isValidMnemonic(vector24), true);
  assert.equal(isValidMnemonic(ABANDON), true); // 12-word vector still restores
  assert.equal(isValidMnemonic("abandon ".repeat(24).trim()), false); // bad checksum
  assert.equal(isValidMnemonic("abandon ".repeat(11) + "abandon"), false);
});

test("wallet charges no fee; foundation is voluntary donations only", () => {
  // Zero fee, by decision (2026-12-08): no per-transaction fee, no
  // accrual ledger, no deposit system. Users pay only network fees.
  assert.equal(WALLET_FEE_USD, 0);
  // The old fee module is gone, and no source file references it or any
  // accrual/deposit machinery.
  assert.equal(existsSync(new URL("../src/foundation-fee.js", import.meta.url)), false);
  for (const file of ["../src/main.js", "../src/i18n.js", "../src/foundation.js"]) {
    const src = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(src, /foundation-fee|feeLedger|accrueFee|planFoundation|FOUNDATION_FEE_|0\.005/,
      `${file} must not reference any wallet fee`);
  }
  // Donation addresses are empty placeholders: donate stays gated, and
  // no address is invented, on every chain.
  assert.deepEqual(FOUNDATION_ADDRESSES, { evm: "", bitcoin: "", solana: "" });
  for (const chain of ["evm", "btc", "bitcoin", "sol", "solana"]) {
    assert.equal(donationAddressFor(chain), null);
    assert.equal(isDonationAddressConfigured(chain), false);
  }
  // Once governance publishes a multisig address, it resolves — still
  // only ever used for a voluntary, user-signed donation send.
  assert.equal(
    donationAddressFor("evm", { evm: "0x0000000000000000000000000000000000000001" }),
    "0x0000000000000000000000000000000000000001"
  );
  assert.throws(() => donationAddressFor("dogecoin"), /Unknown chain/);
});

test("i18n: English default, Bengali complete, RTL languages, fallback", () => {
  assert.equal(DEFAULT_LANGUAGE, "en");
  const codes = LANGUAGES.map((l) => l.code);
  for (const code of ["en", "bn", "ar", "hi", "zh", "ja", "fa", "id", "es",
    "fr", "pt", "ru", "ur", "tr", "ko", "de", "vi"]) {
    assert.ok(codes.includes(code), `language ${code} offered`);
  }
  // Bengali covers every English key.
  for (const key of Object.keys(TRANSLATIONS.en)) {
    assert.ok(TRANSLATIONS.bn[key], `Bengali translation missing: ${key}`);
  }
  // Every language covers the core interface keys.
  const core = ["receive", "send", "addresses", "foundation", "network",
    "password", "unlock", "create", "import", "back", "copyAddress",
    "refresh", "balance", "autoLock", "recipient", "amount", "review",
    "confirmTitle", "networkFee", "signSend", "cancel",
    "donate", "zeroFee", "language"];
  for (const { code } of LANGUAGES) {
    for (const key of core) {
      assert.ok(TRANSLATIONS[code]?.[key], `${code} missing core key ${key}`);
    }
  }
  // RTL only for Arabic, Persian, Urdu.
  assert.equal(isRtlLanguage("ar"), true);
  assert.equal(isRtlLanguage("fa"), true);
  assert.equal(isRtlLanguage("ur"), true);
  assert.equal(isRtlLanguage("bn"), false);
  assert.equal(isRtlLanguage("en"), false);
  // Translation, interpolation and English fallback for long paragraphs.
  assert.equal(t("bn", "receive"), "রিসিভ");
  assert.equal(t("en", "amount", { symbol: "ETH" }), "Amount (ETH)");
  assert.equal(t("ar", "unauditedBody"), TRANSLATIONS.en.unauditedBody);
  assert.equal(t("xx", "receive"), "Receive");
  // Persistence round-trip; unknown codes rejected to default.
  const store = new Map();
  const fakeStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
  };
  assert.equal(loadLanguage(fakeStorage), "en");
  assert.equal(saveLanguage("bn", fakeStorage), "bn");
  assert.equal(loadLanguage(fakeStorage), "bn");
  assert.equal(saveLanguage("xx", fakeStorage), "en");
});

test("auto-lock: leaving locks, returning never unlocks, no manual buttons", () => {
  // Decision logic: backgrounding (hidden) locks, becoming visible does not.
  assert.equal(shouldAutoLock("visibilitychange", "hidden"), true);
  assert.equal(shouldAutoLock("visibilitychange", "visible"), false);
  for (const type of ["pagehide", "beforeunload", "freeze"]) {
    assert.equal(shouldAutoLock(type, "visible"), true, `${type} locks`);
    assert.ok(AUTO_LOCK_EVENTS.includes(type));
  }
  assert.equal(shouldAutoLock("click", "hidden"), false);

  // Listener wiring with fake window/document.
  const win = new EventTarget();
  const doc = new EventTarget();
  doc.visibilityState = "visible";
  let locks = 0;
  const uninstall = installAutoLock({ target: win, doc, onLock: () => { locks += 1; } });
  doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal(locks, 0, "still visible: no lock");
  doc.visibilityState = "hidden";
  doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal(locks, 1, "backgrounded: locked");
  win.dispatchEvent(new Event("pagehide"));
  win.dispatchEvent(new Event("beforeunload"));
  assert.equal(locks, 3, "close/reload/navigate away: locked");
  uninstall();
  win.dispatchEvent(new Event("pagehide"));
  doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal(locks, 3, "uninstalled: no further locks");

  // No manual Lock/Remove buttons or their text anywhere in the UI source,
  // in any language; auto-lock is wired up instead.
  const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  assert.doesNotMatch(main, /id="lock"|id="remove"|tr\("lock"\)|tr\("remove"\)|tr\("lockNote"\)|removeVault/);
  assert.match(main, /installAutoLock\(\{ onLock: lockWallet \}\)/);
  const i18n = readFileSync(new URL("../src/i18n.js", import.meta.url), "utf8");
  assert.doesNotMatch(i18n, /Lock wallet|Remove wallet from this device|lockNote/);
  for (const { code } of LANGUAGES) {
    assert.ok(TRANSLATIONS[code]?.autoLock, `${code} has autoLock note`);
    assert.equal(TRANSLATIONS[code]?.lock, undefined, `${code} has no lock button text`);
    assert.equal(TRANSLATIONS[code]?.remove, undefined, `${code} has no remove button text`);
  }
});

test("logo opens Settings; password change and seed backup require password", () => {
  const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  // Every logo (header, sidebar, welcome hero, account avatar) is a
  // settings button; opening Settings never burns a fresh receive index.
  assert.ok((main.match(/data-logo-settings/g) || []).length >= 5);
  assert.match(main, /function openSettings\(/);
  assert.doesNotMatch(main, /openSettings\([^)]*\)\s*\{[^}]*openReceive/);
  // Change password verifies the current password against the vault and
  // re-encrypts the same seed; seed backup also re-checks the password.
  assert.match(main, /decryptVault\(loadVault\(\), current\)/);
  assert.match(main, /encryptVault\(mnemonic, next\)/);
  assert.match(main, /decryptVault\(loadVault\(\), pw\)/);
  assert.match(main, /settingsSeedShown = false/);
  for (const key of ["settings", "changePassword", "backupSeed", "autoLockExplain"]) {
    assert.ok(TRANSLATIONS.en[key], `en has ${key}`);
    assert.ok(TRANSLATIONS.bn[key], `bn has ${key}`);
  }
});

test("home matches reference: Stablecoins section before Crypto, eye toggle", () => {
  const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  const stableAt = main.indexOf('tr("stablecoins")');
  const cryptoAt = main.indexOf('tr("crypto")');
  assert.ok(stableAt > 0 && cryptoAt > stableAt, "Stablecoins first, then Crypto");
  assert.match(main, /data-crypto="\$\{a\.id\}"/);
  for (const id of ["btc", "eth", "sol", "bnb"]) assert.match(main, new RegExp(`id: "${id}"`));
  assert.match(main, /id="toggle-hide"/);
  assert.doesNotMatch(main, /class="card holdings"/);
  assert.ok(TRANSLATIONS.en.stablecoins && TRANSLATIONS.bn.stablecoins);
});

test("mainnet only: defaults are Ethereum/Bitcoin/Solana mainnet, no test networks", () => {
  assert.equal(NETWORKS[0].id, "ethereum");
  assert.deepEqual(NETWORKS.map((n) => n.id),
    ["ethereum", "polygon", "bnb", "arbitrum", "base"]);
  assert.deepEqual(BTC_NETWORKS.map((n) => n.id), ["btc-mainnet"]);
  assert.equal(BTC_NETWORKS[0].coinType, 0);
  assert.deepEqual(SOL_NETWORKS.map((n) => n.id), ["sol-mainnet"]);
  for (const n of [...NETWORKS, ...BTC_NETWORKS, ...SOL_NETWORKS]) {
    assert.equal(n.testnet, undefined, `${n.id} carries no testnet flag`);
    assert.doesNotMatch(`${n.id} ${n.name} ${n.rpcUrl ?? n.api}`,
      /sepolia|testnet|devnet/i, `${n.id} is a mainnet`);
  }
  // No test-network wording left in the UI source or translations.
  for (const file of ["../src/main.js", "../src/i18n.js", "../src/wallet.js",
    "../src/chains.js", "../src/tokens.js", "../src/rotation.js"]) {
    const src = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(src, /sepolia|testnet|devnet/i,
      `${file} must not mention test networks`);
  }
});
