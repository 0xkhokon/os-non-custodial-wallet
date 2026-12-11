// AI Wallet assistant — data-analysis chat, NOT a language model.
//
// There is no LLM API key in this wallet, so this assistant is honest
// about what it is: rule/data-based analysis over live public market
// data (market.js multi-source fallback) and the user's real balances.
// It understands simple questions (English + Bengali keywords), answers
// with analysis cards, and can PROPOSE trades — every trade still needs
// the user's explicit confirmation, paper mode is practice only, and
// live swap execution is not integrated (proposal-only, as in agent.js).
// No profit is promised; risk scores are heuristics, not predictions.

import { AGENT_COINS, sanitizeAgentSettings } from "./agent.js";
import { TRADE_PAIRS, indicators, analyzeChart } from "./market.js";

export const QUICK_ACTIONS = [
  { id: "analyze-btc", intent: "analyze", coin: "BTC" },
  { id: "market-mood", intent: "mood" },
  { id: "portfolio", intent: "portfolio" },
  { id: "opportunities", intent: "opportunities" },
];

const COIN_ALIASES = [
  ["BTC", ["btc", "bitcoin", "বিটকয়েন"]],
  ["ETH", ["eth", "ethereum", "ইথেরিয়াম", "ইথার"]],
  ["SOL", ["sol", "solana", "সোলানা"]],
  ["BNB", ["bnb", "binance coin", "বিএনবি"]],
  ["USDT", ["usdt", "tether", "টিথার"]],
  ["USDC", ["usdc"]],
  ["DAI", ["dai"]],
];

export function detectCoin(text) {
  const s = ` ${String(text || "").toLowerCase()} `;
  for (const [symbol, aliases] of COIN_ALIASES) {
    if (aliases.some((a) => s.includes(a.length <= 4 ? ` ${a} ` : a) ||
        s.includes(`${a}?`) || s.includes(`${a},`) || s.includes(`${a}.`))) {
      return symbol;
    }
  }
  return null;
}

/**
 * Parse a chat question into an intent. Pure and testable.
 * Returns { intent, coin?, action?, amountUsd? } where intent is one of
 * analyze | mood | portfolio | opportunities | trade | help | unknown.
 */
export function parseIntent(text) {
  const raw = String(text || "").trim();
  const s = raw.toLowerCase();
  const coin = detectCoin(raw);
  const amountMatch = s.replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(?:usd|usdt|dollars?|ডলার|\$)?/);
  const amountUsd = amountMatch ? Number(amountMatch[1]) : null;
  const has = (...words) => words.some((w) => s.includes(w));

  if (has("buy", "কিনতে", "কিনব", "কেনা") && coin) {
    return { intent: "trade", action: "buy", coin, amountUsd };
  }
  if (has("sell", "বেচতে", "বেচব", "বিক্রি") && coin) {
    return { intent: "trade", action: "sell", coin, amountUsd };
  }
  if (has("portfolio", "my balance", "my coins", "holdings", "পোর্টফোলিও", "আমার ব্যালান্স", "আমার কয়েন", "আমার সম্পদ")) {
    return { intent: "portfolio" };
  }
  if (has("opportunit", "chance", "সুযোগ", "কোনটা ভালো", "best coin")) {
    return { intent: "opportunities" };
  }
  if (has("mood", "market", "sentiment", "fear", "greed", "বাজার", "মার্কেট")) {
    return { intent: "mood", coin };
  }
  if (coin) return { intent: "analyze", coin };
  if (has("help", "what can you", "সাহায্য", "কি করতে পারো", "কী করতে পারো")) {
    return { intent: "help" };
  }
  return { intent: "unknown" };
}

/** Heuristic 0–100 risk score. Higher = riskier right now. Not a prediction. */
export function riskScore({ change24h = 0, rsi = null, volatilityPct = null, stable = false } = {}) {
  if (stable) return { score: 5, label: "low" };
  let score = 35;
  score += Math.min(30, Math.abs(Number(change24h) || 0) * 2.2);
  if (volatilityPct != null && Number.isFinite(volatilityPct)) {
    score += Math.min(20, volatilityPct * 4);
  }
  if (rsi != null && Number.isFinite(rsi)) {
    if (rsi > 70 || rsi < 30) score += 15;
    else if (rsi > 60 || rsi < 40) score += 7;
  }
  score = Math.max(0, Math.min(100, Math.round(score)));
  const label = score < 30 ? "low" : score < 55 ? "medium" : score < 75 ? "high" : "extreme";
  return { score, label };
}

function volatilityPct(candles) {
  if (!candles?.length) return null;
  const ranges = candles.slice(-24).map((c) =>
    c.close > 0 ? ((c.high - c.low) / c.close) * 100 : 0);
  return ranges.reduce((a, b) => a + b, 0) / ranges.length;
}

/**
 * Build a token analysis card from live candles + ticker.
 * candles may be null for stablecoins (price-only analysis).
 */
export function tokenAnalysis(symbol, { candles = null, ticker = null, price = null, settings = null } = {}) {
  const coin = AGENT_COINS.find((c) => c.symbol === symbol) || { symbol, name: symbol, stable: false };
  const pair = TRADE_PAIRS.find((p) => p.base === symbol);
  const ind = candles?.length ? indicators(candles) : null;
  const priceUsd = ind?.lastClose ?? ticker?.last ?? price?.usd ?? null;
  const change24h = ticker?.changePct ?? price?.change24h ?? null;
  const chart = candles?.length && pair
    ? analyzeChart(candles, pair, settings || {})
    : null;
  const trend = !ind || ind.lastEma == null || ind.lastMa == null ? null
    : ind.lastEma > ind.lastMa ? "up" : "down";
  const risk = riskScore({
    change24h: change24h ?? 0,
    rsi: ind?.lastRsi ?? null,
    volatilityPct: volatilityPct(candles),
    stable: coin.stable,
  });
  return {
    symbol, name: coin.name, stable: !!coin.stable,
    priceUsd, change24h,
    high24h: ticker?.high ?? null, low24h: ticker?.low ?? null,
    volume24h: ticker?.quoteVolume ?? null,
    rsi: ind?.lastRsi ?? null, ma20: ind?.lastMa ?? null, ema: ind?.lastEma ?? null,
    trend, risk,
    signal: chart?.action ?? (coin.stable ? "hold" : null),
    score: chart?.score ?? 0,
    reasons: chart?.reasons ?? [],
  };
}

/** Market mood from several token analyses (majors). */
export function marketMood(analyses) {
  const rows = (analyses || []).filter((a) => !a.stable && a.change24h != null);
  if (!rows.length) return null;
  const avgChange = rows.reduce((a, r) => a + r.change24h, 0) / rows.length;
  const up = rows.filter((r) => r.change24h > 0).length;
  const trendUp = rows.filter((r) => r.trend === "up").length;
  let score = 50 + avgChange * 4 + (up / rows.length - 0.5) * 30 +
    (trendUp / rows.length - 0.5) * 20;
  score = Math.max(0, Math.min(100, Math.round(score)));
  const label = score < 25 ? "fearful" : score < 45 ? "cautious"
    : score < 55 ? "neutral" : score < 75 ? "positive" : "greedy";
  return { score, label, avgChange, up, total: rows.length, trendUp };
}

/** Rank buy opportunities: positive signal, lower risk first. */
export function findOpportunities(analyses, settings) {
  const s = sanitizeAgentSettings(settings);
  return (analyses || [])
    .filter((a) => !a.stable && a.signal === "buy" && s.allowed.includes(a.symbol) &&
      (settings?.riskCap == null || a.risk.score <= settings.riskCap))
    .sort((a, b) => (b.score - a.score) || (a.risk.score - b.risk.score))
    .map((a) => ({ ...a, amountUsd: Math.min(s.maxPerTradeUsd, s.maxDailyUsd) }));
}

/**
 * Portfolio summary from real holdings + live prices.
 * holdings: [{ symbol, amount }]; prices: { SYM: { usd, change24h } }
 */
export function portfolioSummary(holdings, prices) {
  const rows = (holdings || [])
    .filter((h) => Number(h.amount) > 0)
    .map((h) => {
      const price = prices?.[h.symbol]?.usd ?? null;
      const valueUsd = price != null ? Number(h.amount) * price : null;
      const stable = !!AGENT_COINS.find((c) => c.symbol === h.symbol)?.stable;
      return { symbol: h.symbol, amount: Number(h.amount), priceUsd: price, valueUsd, stable };
    })
    .sort((a, b) => (b.valueUsd ?? 0) - (a.valueUsd ?? 0));
  const totalUsd = rows.reduce((a, r) => a + (r.valueUsd ?? 0), 0);
  for (const r of rows) r.sharePct = totalUsd > 0 && r.valueUsd != null ? (r.valueUsd / totalUsd) * 100 : null;
  const stableUsd = rows.filter((r) => r.stable).reduce((a, r) => a + (r.valueUsd ?? 0), 0);
  const notes = [];
  if (!rows.length) notes.push("empty");
  if (totalUsd > 0 && stableUsd / totalUsd > 0.8) notes.push("mostlyStable");
  if (rows[0]?.sharePct > 70 && rows.length > 1) notes.push("concentrated");
  if (rows.length >= 4) notes.push("diversified");
  return { rows, totalUsd, stablePct: totalUsd > 0 ? (stableUsd / totalUsd) * 100 : null, notes };
}

/** Build a capped trade proposal from a chat request. Never executes. */
export function buildTradeProposal({ action, coin, amountUsd, priceUsd, settings }) {
  const s = sanitizeAgentSettings(settings);
  if (!["buy", "sell"].includes(action)) throw new Error("Unknown action");
  if (!AGENT_COINS.some((c) => c.symbol === coin)) throw new Error("Unknown coin");
  if (!(priceUsd > 0)) throw new Error("Price unavailable");
  const requested = Number(amountUsd) > 0 ? Number(amountUsd) : s.maxPerTradeUsd;
  const capped = Math.min(requested, s.maxPerTradeUsd, s.maxDailyUsd);
  const stable = AGENT_COINS.find((c) => c.stable && s.allowed.includes(c.symbol))?.symbol || "USDT";
  return {
    id: `chat-${coin}-${action}-${Date.now()}`,
    action, coin, withCoin: stable,
    amountUsd: Math.round(capped * 100) / 100,
    requestedUsd: requested,
    wasCapped: capped < requested,
    priceUsd, change24h: 0, reason: "chat",
    estReceive: action === "buy" ? capped / priceUsd : capped,
  };
}
