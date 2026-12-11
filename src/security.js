// Security helpers: password strength, unlock lockout, idle auto-lock
// choices, recipient-address verification, and a Security Center score.
//
// Honest scope: these measures raise the cost of guessing, phishing and
// mistakes. No wallet is unhackable. If the seed phrase or password is
// compromised, funds are lost — see SECURITY.md for the full threat
// model (AI-driven hacking, quantum computers, ordinary hackers).

export const SECURITY_STORAGE_KEY = "os-noncustodial-wallet:security:v1";
export const ATTEMPTS_STORAGE_KEY = "os-noncustodial-wallet:unlock-attempts:v1";

/** Idle auto-lock choices in minutes. 0 = only lock when leaving. */
export const AUTO_LOCK_CHOICES = [0, 1, 5, 15, 30];
export const DEFAULT_AUTO_LOCK_MINUTES = 5;

const COMMON = [
  "password", "123456", "12345678", "qwerty", "letmein", "admin",
  "wallet", "bitcoin", "crypto", "khokon", "habiba", "allah",
  "iloveyou", "abc123", "111111", "000000", "654321",
];

/**
 * Password strength estimate (0–100). Length dominates, as it should:
 * a long passphrase beats a short symbol soup against offline guessing
 * of a copied vault, even with PBKDF2 stretching each guess.
 */
export function passwordStrength(pw = "") {
  const s = String(pw);
  const checks = {
    length8: s.length >= 8,
    length12: s.length >= 12,
    length16: s.length >= 16,
    mixedCase: /[a-z]/.test(s) && /[A-Z]/.test(s),
    digit: /\d/.test(s),
    symbol: /[^A-Za-z0-9]/.test(s),
    notCommon: !COMMON.some((w) => s.toLowerCase().includes(w)),
    notRepeated: !/(.)\1{3,}/.test(s) && !/^(0123|1234|2345|3456|4567|5678|6789|abcd|qwer)/i.test(s),
  };
  let score = 0;
  if (checks.length8) score += 20;
  if (checks.length12) score += 20;
  if (checks.length16) score += 15;
  if (checks.mixedCase) score += 10;
  if (checks.digit) score += 10;
  if (checks.symbol) score += 10;
  if (checks.notCommon) score += 10;
  if (checks.notRepeated) score += 5;
  if (!checks.length8) score = Math.min(score, 20);
  const label = score >= 80 ? "strong" : score >= 55 ? "good"
    : score >= 35 ? "fair" : "weak";
  return { score, label, checks };
}

/**
 * Exponential unlock delay after failed attempts. The vault KDF already
 * makes each guess expensive; this adds a growing pause in the UI so
 * scripted guessing through the unlock screen slows to a crawl.
 * Attempts 1–2 free (typos), then 5s, 15s, 45s, 2m, 5m, capped 15m.
 */
export function lockoutDelayMs(failedAttempts) {
  const n = Math.max(0, Math.floor(failedAttempts) || 0);
  if (n <= 2) return 0;
  return Math.min(15 * 60_000, 5_000 * 3 ** (n - 3));
}

export function loadAttempts(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(ATTEMPTS_STORAGE_KEY);
    const v = raw ? JSON.parse(raw) : null;
    if (v && Number.isFinite(v.count) && Number.isFinite(v.until)) return v;
  } catch { /* ignore */ }
  return { count: 0, until: 0 };
}
export function recordFailedAttempt(storage = globalThis.localStorage, now = Date.now()) {
  const prev = loadAttempts(storage);
  const count = prev.count + 1;
  const state = { count, until: now + lockoutDelayMs(count) };
  try { storage?.setItem(ATTEMPTS_STORAGE_KEY, JSON.stringify(state)); } catch { /* ignore */ }
  return state;
}
export function clearAttempts(storage = globalThis.localStorage) {
  try { storage?.removeItem(ATTEMPTS_STORAGE_KEY); } catch { /* ignore */ }
}
export function lockoutRemainingMs(storage = globalThis.localStorage, now = Date.now()) {
  return Math.max(0, loadAttempts(storage).until - now);
}

export function loadSecuritySettings(storage = globalThis.localStorage) {
  const defaults = { autoLockMinutes: DEFAULT_AUTO_LOCK_MINUTES, backupConfirmed: false };
  try {
    const raw = storage?.getItem(SECURITY_STORAGE_KEY);
    const v = raw ? JSON.parse(raw) : null;
    if (!v) return defaults;
    return {
      autoLockMinutes: AUTO_LOCK_CHOICES.includes(v.autoLockMinutes)
        ? v.autoLockMinutes : DEFAULT_AUTO_LOCK_MINUTES,
      backupConfirmed: v.backupConfirmed === true,
    };
  } catch {
    return defaults;
  }
}
export function saveSecuritySettings(settings, storage = globalThis.localStorage) {
  const clean = {
    autoLockMinutes: AUTO_LOCK_CHOICES.includes(settings?.autoLockMinutes)
      ? settings.autoLockMinutes : DEFAULT_AUTO_LOCK_MINUTES,
    backupConfirmed: settings?.backupConfirmed === true,
  };
  try { storage?.setItem(SECURITY_STORAGE_KEY, JSON.stringify(clean)); } catch { /* ignore */ }
  return clean;
}

/**
 * Recipient checks before signing. Returns warning codes the UI turns
 * into plain-language warnings; sending is never silently blocked by
 * heuristics, but the user must see and confirm them.
 * - "ownAddress": sending to one of your own shown addresses (reuse /
 *   pointless transfer, and it links addresses on-chain).
 * - "lookalike": same first/last characters as an own/known address but
 *   not identical — the classic address-poisoning pattern.
 * - "checksumCase": EVM address without EIP-55 mixed-case checksum, so
 *   a typo cannot be detected from the casing.
 */
export function recipientWarnings(address, ownAddresses = [], chain = "evm") {
  const warnings = [];
  const to = String(address || "").trim();
  if (!to) return warnings;
  const lower = to.toLowerCase();
  const own = ownAddresses.map((a) => String(a).trim()).filter(Boolean);
  if (own.some((a) => a.toLowerCase() === lower)) warnings.push("ownAddress");
  const head = lower.slice(0, 6);
  const tail = lower.slice(-4);
  const lookalike = own.some((a) => {
    const o = a.toLowerCase();
    return o !== lower && o.slice(0, 6) === head && o.slice(-4) === tail;
  });
  if (lookalike) warnings.push("lookalike");
  if (chain === "evm" && /^0x[0-9a-fA-F]{40}$/.test(to)
      && (to === lower || to === `0x${to.slice(2).toUpperCase()}`)) {
    warnings.push("checksumCase");
  }
  return warnings;
}

/** Large-amount gate: at/above this share of the shown balance. */
export const LARGE_SEND_SHARE = 0.5;
export function isLargeSend(amount, balance) {
  const a = Number(amount);
  const b = Number(balance);
  return Number.isFinite(a) && Number.isFinite(b) && b > 0 && a / b >= LARGE_SEND_SHARE;
}

/**
 * Security Center checklist score (0–100) from facts the wallet can
 * actually verify locally. Nothing here is theatre: each item is a
 * real setting or a user-confirmed backup.
 */
export function securityScore({ backupConfirmed, autoLockMinutes, passwordScore } = {}) {
  const items = [
    { id: "vaultEncryption", ok: true, points: 25 }, // AES-GCM-256 + PBKDF2 600k, always on
    { id: "freshAddresses", ok: true, points: 20 },  // rotation always on
    { id: "autoLockLeave", ok: true, points: 15 },   // locks on leave, always on
    { id: "idleAutoLock", ok: Number(autoLockMinutes) > 0, points: 15 },
    { id: "backupConfirmed", ok: backupConfirmed === true, points: 15 },
    {
      id: "strongPassword",
      ok: Number(passwordScore) >= 55,
      points: 10,
      unknown: passwordScore == null,
    },
  ];
  const score = items.reduce((sum, i) => sum + (i.ok ? i.points : 0), 0);
  return { score, items };
}

/** Best-effort wipe of a mutable byte buffer. JS strings cannot be wiped. */
export function wipeBytes(bytes) {
  if (bytes && typeof bytes.fill === "function") bytes.fill(0);
}
