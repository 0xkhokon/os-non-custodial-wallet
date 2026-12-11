// User customization — everything is user-owned and stored locally.
//
// Theme/accent, home layout, watchlist and AI agent parameters are all
// editable by the user, exportable/importable as JSON, and the code is
// fully open source: fork it, change anything, send a pull request.
// No settings ever leave the device unless the user exports them.

export const CUSTOM_STORAGE_KEY = "os-noncustodial-wallet:custom:v1";
export const CUSTOM_EXPORT_VERSION = 1;

export const ACCENTS = {
  green: { accent: "#0e7a4f", dark: "#0a5c3c", tint: "#edf5f0" },
  gold: { accent: "#a97f2f", dark: "#7d5c1d", tint: "#faf3df" },
  blue: { accent: "#2563eb", dark: "#1d4ed8", tint: "#eaf0fe" },
  purple: { accent: "#7c3aed", dark: "#5b21b6", tint: "#f1eafe" },
  rose: { accent: "#be3455", dark: "#93263f", tint: "#fdeef1" },
  slate: { accent: "#475569", dark: "#334155", tint: "#eef2f6" },
};
export const WATCHLIST_COINS = ["BTC", "ETH", "SOL", "BNB", "USDT", "USDC", "DAI"];
export const HOME_SECTIONS = ["stablecoins", "crypto"];

export function defaultCustom() {
  return {
    accent: "green",
    homeOrder: ["stablecoins", "crypto"],
    homeShow: { stablecoins: true, crypto: true },
    watchlist: ["BTC", "ETH", "SOL", "BNB"],
    agent: {
      rsiOversold: 30, rsiOverbought: 70,
      maPeriod: 20, emaPeriod: 9,
      riskTolerance: "balanced", // cautious | balanced | bold (risk-score cap)
    },
  };
}

const clampNum = (v, fallback, min, max) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

export function sanitizeCustom(raw) {
  const d = defaultCustom();
  if (!raw || typeof raw !== "object") return d;
  const accent = ACCENTS[raw.accent] ? raw.accent : d.accent;
  let homeOrder = Array.isArray(raw.homeOrder)
    ? raw.homeOrder.filter((s) => HOME_SECTIONS.includes(s)) : [];
  homeOrder = [...new Set([...homeOrder, ...HOME_SECTIONS])];
  const homeShow = {
    stablecoins: raw.homeShow?.stablecoins !== false,
    crypto: raw.homeShow?.crypto !== false,
  };
  if (!homeShow.stablecoins && !homeShow.crypto) homeShow.crypto = true;
  const watchlist = Array.isArray(raw.watchlist)
    ? [...new Set(raw.watchlist.filter((s) => WATCHLIST_COINS.includes(s)))] : d.watchlist;
  const a = raw.agent && typeof raw.agent === "object" ? raw.agent : {};
  let rsiOversold = clampNum(a.rsiOversold, d.agent.rsiOversold, 5, 49);
  let rsiOverbought = clampNum(a.rsiOverbought, d.agent.rsiOverbought, 51, 95);
  if (rsiOverbought - rsiOversold < 10) { rsiOversold = 30; rsiOverbought = 70; }
  return {
    accent, homeOrder, homeShow,
    watchlist: watchlist.length ? watchlist : d.watchlist,
    agent: {
      rsiOversold, rsiOverbought,
      maPeriod: Math.round(clampNum(a.maPeriod, d.agent.maPeriod, 5, 100)),
      emaPeriod: Math.round(clampNum(a.emaPeriod, d.agent.emaPeriod, 3, 50)),
      riskTolerance: ["cautious", "balanced", "bold"].includes(a.riskTolerance)
        ? a.riskTolerance : d.agent.riskTolerance,
    },
  };
}

export function loadCustom(storage = globalThis.localStorage) {
  try {
    return sanitizeCustom(JSON.parse(storage?.getItem(CUSTOM_STORAGE_KEY) || "null"));
  } catch { return defaultCustom(); }
}
export function saveCustom(custom, storage = globalThis.localStorage) {
  const clean = sanitizeCustom(custom);
  try { storage?.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(clean)); } catch { /* ignore */ }
  return clean;
}

/** Export bundle: customization + agent settings + language. Never keys/seeds. */
export function exportSettings({ custom, agent, language }) {
  return JSON.stringify({
    app: "os-non-custodial-wallet",
    version: CUSTOM_EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    custom: sanitizeCustom(custom),
    agent: agent || null,
    language: language || "en",
  }, null, 2);
}

/** Parse an exported bundle. Throws on anything that is not ours. */
export function importSettings(json) {
  const data = typeof json === "string" ? JSON.parse(json) : json;
  if (!data || data.app !== "os-non-custodial-wallet" || !data.custom) {
    throw new Error("Not an OS Wallet settings file");
  }
  return {
    custom: sanitizeCustom(data.custom),
    agent: data.agent || null,
    language: typeof data.language === "string" ? data.language : "en",
  };
}

/** Max risk score the agent may propose under the user's tolerance. */
export function riskCap(custom) {
  return { cautious: 45, balanced: 70, bold: 100 }[sanitizeCustom(custom).agent.riskTolerance];
}
