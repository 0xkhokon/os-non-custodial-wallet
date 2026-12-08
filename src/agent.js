// AI Agent trading assistant — proposal only, never autonomous.
//
// The agent reads public price data, applies the user's own strategy and
// risk limits, and PROPOSES trades with reasoning. Nothing executes
// without the user's explicit confirmation, and in live mode even a
// confirmed proposal does not move funds yet: no swap route is
// integrated, so confirmation saves an approved plan (review only).
// Paper mode simulates trades against a local practice balance.
// Keys never leave the device; there is no custody and no profit promise.

export const AGENT_STORAGE_KEY = "os-noncustodial-wallet:agent:v1";
export const PAPER_STORAGE_KEY = "os-noncustodial-wallet:agent-paper:v1";

export const AGENT_COINS = [
  { symbol: "USDT", name: "Tether USD", stable: true, gecko: "tether" },
  { symbol: "USDC", name: "USD Coin", stable: true, gecko: "usd-coin" },
  { symbol: "DAI", name: "Dai", stable: true, gecko: "dai" },
  { symbol: "BTC", name: "Bitcoin", stable: false, gecko: "bitcoin" },
  { symbol: "ETH", name: "Ethereum", stable: false, gecko: "ethereum" },
  { symbol: "SOL", name: "Solana", stable: false, gecko: "solana" },
  { symbol: "BNB", name: "BNB", stable: false, gecko: "binancecoin" },
];

export const STRATEGIES = {
  // 24h move (percent) needed before the agent proposes acting.
  conservative: { buyDipPct: -6, sellRisePct: 8, allocationPct: 25 },
  balanced: { buyDipPct: -4, sellRisePct: 6, allocationPct: 50 },
  aggressive: { buyDipPct: -2, sellRisePct: 4, allocationPct: 100 },
};

export function defaultAgentSettings() {
  return {
    strategy: "balanced",
    maxPerTradeUsd: 50,
    allowed: ["USDT", "USDC", "BTC", "ETH", "SOL", "BNB"],
    maxDailyUsd: 200,
    paperMode: true,
  };
}

export function sanitizeAgentSettings(raw) {
  const d = defaultAgentSettings();
  if (!raw || typeof raw !== "object") return d;
  const strategy = STRATEGIES[raw.strategy] ? raw.strategy : d.strategy;
  const num = (v, fallback, min, max) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };
  const allowed = Array.isArray(raw.allowed)
    ? raw.allowed.filter((s) => AGENT_COINS.some((c) => c.symbol === s))
    : d.allowed;
  return {
    strategy,
    maxPerTradeUsd: num(raw.maxPerTradeUsd, d.maxPerTradeUsd, 1, 100000),
    maxDailyUsd: num(raw.maxDailyUsd, d.maxDailyUsd, 1, 1000000),
    allowed: allowed.length ? [...new Set(allowed)] : d.allowed,
    paperMode: raw.paperMode !== false,
  };
}

export function loadAgentSettings(storage = globalThis.localStorage) {
  try {
    return sanitizeAgentSettings(JSON.parse(storage?.getItem(AGENT_STORAGE_KEY) || "null"));
  } catch { return defaultAgentSettings(); }
}
export function saveAgentSettings(settings, storage = globalThis.localStorage) {
  const clean = sanitizeAgentSettings(settings);
  try { storage?.setItem(AGENT_STORAGE_KEY, JSON.stringify(clean)); } catch { /* ignore */ }
  return clean;
}

/** Fetch USD prices + 24h change from CoinGecko's public API (no key).
 *  Throws when unreachable — the UI must say prices are unavailable
 *  rather than inventing numbers. */
export async function fetchPrices(fetchImpl = globalThis.fetch) {
  const ids = AGENT_COINS.map((c) => c.gecko).join(",");
  const url = `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd&include_24hr_change=true`;
  const res = await fetchImpl(url, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`Price service returned ${res.status}`);
  const data = await res.json();
  const prices = {};
  for (const coin of AGENT_COINS) {
    const row = data[coin.gecko];
    if (row && Number.isFinite(row.usd)) {
      prices[coin.symbol] = { usd: row.usd, change24h: Number(row.usd_24h_change) || 0 };
    }
  }
  if (!Object.keys(prices).length) throw new Error("No prices returned");
  return prices;
}

/**
 * Turn prices + user limits into proposals. Pure and testable.
 * prices: { SYMBOL: { usd, change24h } }
 * Returns [{ id, action: "buy"|"sell"|"hold", coin, withCoin, amountUsd,
 *            estReceive, priceUsd, change24h, reason }]
 * Buy = spend stablecoin on a dipped coin; sell = move a risen coin
 * back to stablecoin. Amounts never exceed maxPerTradeUsd, and the
 * day's proposals together never exceed maxDailyUsd.
 */
export function analyze(prices, settings) {
  const s = sanitizeAgentSettings(settings);
  const rule = STRATEGIES[s.strategy];
  const stable = AGENT_COINS.find((c) => c.stable && s.allowed.includes(c.symbol))?.symbol || "USDT";
  const proposals = [];
  let dailyLeft = s.maxDailyUsd;
  for (const coin of AGENT_COINS) {
    if (coin.stable || !s.allowed.includes(coin.symbol)) continue;
    const p = prices?.[coin.symbol];
    if (!p || !(p.usd > 0)) continue;
    const change = Number(p.change24h) || 0;
    let action = "hold";
    let reason = "withinRange";
    if (change <= rule.buyDipPct) { action = "buy"; reason = "dip"; }
    else if (change >= rule.sellRisePct) { action = "sell"; reason = "rise"; }
    if (action === "hold") {
      proposals.push({
        id: `${coin.symbol}-hold`, action, coin: coin.symbol, withCoin: stable,
        amountUsd: 0, estReceive: 0, priceUsd: p.usd, change24h: change, reason,
      });
      continue;
    }
    const amountUsd = Math.min(
      s.maxPerTradeUsd * (rule.allocationPct / 100), dailyLeft);
    if (amountUsd < 1) continue;
    dailyLeft -= amountUsd;
    proposals.push({
      id: `${coin.symbol}-${action}`, action, coin: coin.symbol, withCoin: stable,
      amountUsd: round2(amountUsd),
      estReceive: action === "buy" ? amountUsd / p.usd : amountUsd,
      priceUsd: p.usd, change24h: change, reason,
    });
  }
  return proposals;
}

const round2 = (n) => Math.round(n * 100) / 100;

/* ---------------- Paper mode (practice, no real funds) ---------------- */

export function defaultPaper() {
  return { balances: { USDT: 1000 }, history: [] };
}
export function loadPaper(storage = globalThis.localStorage) {
  try {
    const raw = JSON.parse(storage?.getItem(PAPER_STORAGE_KEY) || "null");
    if (raw && raw.balances && Array.isArray(raw.history)) return raw;
  } catch { /* fall through */ }
  return defaultPaper();
}
export function savePaper(paper, storage = globalThis.localStorage) {
  try { storage?.setItem(PAPER_STORAGE_KEY, JSON.stringify(paper)); } catch { /* ignore */ }
  return paper;
}

/** Apply a confirmed proposal to the paper portfolio. Throws if the
 *  practice balance cannot cover it. Returns the updated portfolio. */
export function applyPaperTrade(paper, proposal) {
  if (!proposal || proposal.action === "hold") throw new Error("Nothing to trade");
  const balances = { ...paper.balances };
  const spendCoin = proposal.action === "buy" ? proposal.withCoin : proposal.coin;
  const spendAmount = proposal.action === "buy"
    ? proposal.amountUsd : proposal.amountUsd / proposal.priceUsd;
  const have = balances[spendCoin] || 0;
  if (have < spendAmount) {
    throw new Error(`Paper balance too low: ${have} ${spendCoin}`);
  }
  balances[spendCoin] = have - spendAmount;
  const receiveCoin = proposal.action === "buy" ? proposal.coin : proposal.withCoin;
  balances[receiveCoin] = (balances[receiveCoin] || 0) + proposal.estReceive;
  return {
    balances,
    history: [{
      at: new Date().toISOString(), action: proposal.action,
      coin: proposal.coin, withCoin: proposal.withCoin,
      amountUsd: proposal.amountUsd, priceUsd: proposal.priceUsd, paper: true,
    }, ...paper.history].slice(0, 50),
  };
}
