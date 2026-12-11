// OS Market API — our own unified market-data product.
//
// Honest architecture: raw prices are aggregated server-side (or
// in-browser for the standalone wallet) from public exchange
// endpoints — Kraken, Coinbase, CoinGecko, Binance Vision — then
// normalized, cached, and served through ONE stable interface:
// ours. Other apps integrate against the OS Market API contract
// (docs/API.md), not against each exchange. No API key, no
// tracking, no fake data: if every upstream fails, we say so.
//
// Two ways to use it:
//   1. In-process:  const api = createMarketApi(); api.candles(...)
//   2. Over HTTP:   npm run api   (scripts/market-api-server.mjs)
//      GET /v1/candles?symbol=BTCUSDT&interval=15m&limit=120
//      GET /v1/ticker?symbol=BTCUSDT
//      GET /v1/prices
//      GET /v1/pairs   GET /v1/health

import {
  TRADE_PAIRS, TIMEFRAMES, fetchChartData, fetchSpotPrices, fetchLivePrices,
  indicators, analyzeChart,
} from "./market.js";

export const API_VERSION = "v1";
export const API_NAME = "OS Market API";

const DEFAULT_TTL = { candles: 15_000, ticker: 10_000, prices: 20_000 };
const STALE_GRACE_MS = 5 * 60_000; // serve stale (labeled) if refresh fails

function envelope(data, meta = {}) {
  return {
    ok: true,
    api: API_NAME,
    version: API_VERSION,
    data,
    meta: { generatedAt: new Date().toISOString(), ...meta },
  };
}
function errorEnvelope(code, message) {
  return { ok: false, api: API_NAME, version: API_VERSION,
    error: { code, message } };
}

export class MarketApiError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

function requirePair(symbol) {
  const pair = TRADE_PAIRS.find((p) => p.symbol === String(symbol || "").toUpperCase());
  if (!pair) throw new MarketApiError("unknown_symbol",
    `Unknown symbol. Supported: ${TRADE_PAIRS.map((p) => p.symbol).join(", ")}`, 404);
  return pair;
}
function requireInterval(interval) {
  const tf = String(interval || "15m").toLowerCase();
  if (!TIMEFRAMES.includes(tf)) throw new MarketApiError("unknown_interval",
    `Unknown interval. Supported: ${TIMEFRAMES.join(", ")}`, 400);
  return tf;
}
function clampLimit(limit) {
  const n = Number(limit);
  return Number.isFinite(n) ? Math.min(500, Math.max(10, Math.round(n))) : 120;
}

/**
 * Create an OS Market API client/instance with caching and
 * in-flight de-duplication. Options:
 *   fetchImpl  fetch implementation (tests / server)
 *   ttl        { candles, ticker, prices } cache ms
 *   now        clock (tests)
 */
export function createMarketApi(options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const ttl = { ...DEFAULT_TTL, ...(options.ttl || {}) };
  const now = options.now || Date.now;
  const cache = new Map();   // key -> { at, value }
  const inflight = new Map(); // key -> Promise

  async function cached(key, ttlMs, loader) {
    const hit = cache.get(key);
    if (hit && now() - hit.at < ttlMs) {
      return { value: hit.value, cache: "hit", ageMs: now() - hit.at };
    }
    if (inflight.has(key)) return inflight.get(key);
    const promise = (async () => {
      try {
        const value = await loader();
        cache.set(key, { at: now(), value });
        return { value, cache: "miss", ageMs: 0 };
      } catch (err) {
        // Stale-but-real beats blank: serve last good data, labeled.
        if (hit && now() - hit.at < ttlMs + STALE_GRACE_MS) {
          return { value: hit.value, cache: "stale", ageMs: now() - hit.at };
        }
        throw err;
      } finally {
        inflight.delete(key);
      }
    })();
    inflight.set(key, promise);
    return promise;
  }

  const api = {
    /** Supported pairs + timeframes. */
    pairs() {
      return envelope({
        pairs: TRADE_PAIRS.map(({ symbol, base, quote, name }) =>
          ({ symbol, base, quote, name })),
        intervals: TIMEFRAMES,
      });
    },

    health() {
      return envelope({ status: "ok", cacheEntries: cache.size,
        upstreams: ["Kraken", "Coinbase", "CoinGecko", "Binance Vision"] });
    },

    /** Candles + 24h ticker for one pair/interval. */
    async candles(symbol, interval = "15m", limit = 120) {
      const pair = requirePair(symbol);
      const tf = requireInterval(interval);
      const lim = clampLimit(limit);
      const { value, cache: cacheState, ageMs } = await cached(
        `candles:${pair.symbol}:${tf}:${lim}`, ttl.candles,
        () => fetchChartData(pair.symbol, tf, fetchImpl, lim));
      return envelope({
        symbol: pair.symbol, interval: tf,
        candles: value.candles, ticker: value.ticker,
      }, { source: value.source, cache: cacheState, ageMs,
        note: "Aggregated from public exchange data by OS Market API." });
    },

    /** 24h ticker for one pair. */
    async ticker(symbol) {
      const pair = requirePair(symbol);
      const { value, cache: cacheState, ageMs } = await cached(
        `ticker:${pair.symbol}`, ttl.ticker,
        () => fetchChartData(pair.symbol, "1h", fetchImpl, 30));
      return envelope({ symbol: pair.symbol, ticker: value.ticker },
        { source: value.source, cache: cacheState, ageMs });
    },

    /** Spot USD prices for all supported coins. */
    async prices() {
      const { value, cache: cacheState, ageMs } = await cached(
        "prices", ttl.prices, () => fetchSpotPrices(fetchImpl));
      return envelope({ prices: value },
        { cache: cacheState, ageMs,
          note: "Aggregated from public exchange data by OS Market API." });
    },

    /** Live prices for 1-second ticking UI (no cache: every call fresh). */
    async livePrices() {
      const { prices, source, at } = await fetchLivePrices(fetchImpl);
      return envelope({ prices }, { source, cache: "live", ageMs: 0, at,
        note: "Live tick via OS Market API." });
    },

    /** Indicators + transparent rule-based analysis for a pair. */
    async analysis(symbol, interval = "15m", params = {}) {
      const pair = requirePair(symbol);
      const tf = requireInterval(interval);
      const res = await api.candles(pair.symbol, tf, 200);
      const ind = indicators(res.data.candles, params);
      const reading = analyzeChart(res.data.candles, pair, params);
      return envelope({
        symbol: pair.symbol, interval: tf,
        priceUsd: ind.lastClose, rsi: ind.lastRsi,
        ma: ind.lastMa, ema: ind.lastEma,
        signal: reading.action, score: reading.score,
        reasons: reading.reasons,
      }, { source: res.meta.source, cache: res.meta.cache,
        note: "Open-source rules, no black box. Not financial advice." });
    },

    clearCache() { cache.clear(); },
  };
  return api;
}

/** Shared default instance (wallet UI uses this). */
export const marketApi = createMarketApi();

/**
 * HTTP router for self-hosting: pass pathname + URLSearchParams,
 * get { status, body } JSON. Used by scripts/market-api-server.mjs
 * so anyone can run the OS Market API for their own app.
 */
export async function handleMarketApiRequest(pathname, params, api = marketApi) {
  const get = (k) => (params instanceof URLSearchParams
    ? params.get(k) : params?.[k]) ?? undefined;
  try {
    switch (pathname.replace(/\/+$/, "") || "/") {
      case "/":
      case "/v1":
        return { status: 200, body: envelope({
          endpoints: ["/v1/health", "/v1/pairs",
            "/v1/candles?symbol=BTCUSDT&interval=15m&limit=120",
            "/v1/ticker?symbol=BTCUSDT", "/v1/prices",
            "/v1/analysis?symbol=BTCUSDT&interval=15m"],
          docs: "docs/API.md",
        }) };
      case "/v1/health": return { status: 200, body: api.health() };
      case "/v1/pairs": return { status: 200, body: api.pairs() };
      case "/v1/candles":
        return { status: 200, body: await api.candles(
          get("symbol"), get("interval") || "15m", get("limit")) };
      case "/v1/ticker":
        return { status: 200, body: await api.ticker(get("symbol")) };
      case "/v1/prices": return { status: 200, body: await api.prices() };
      case "/v1/analysis":
        return { status: 200, body: await api.analysis(
          get("symbol"), get("interval") || "15m") };
      default:
        return { status: 404, body: errorEnvelope("not_found",
          `No such endpoint: ${pathname}. See /v1`) };
    }
  } catch (err) {
    if (err instanceof MarketApiError) {
      return { status: err.status, body: errorEnvelope(err.code, err.message) };
    }
    return { status: 502, body: errorEnvelope("upstream_unavailable",
      err?.message || "All upstream market sources failed.") };
  }
}
