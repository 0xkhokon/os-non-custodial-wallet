// Market data + indicators — clean rebuild.
//
// How big wallets do charts: fetch public price history, render
// locally. Sources are tried in order; every one is a public,
// no-key, browser-CORS-friendly endpoint (verified live):
//   1. Kraken      api.kraken.com      CORS echoes Origin
//   2. Coinbase    api.exchange.coinbase.com  CORS *
//   3. CoinGecko   api.coingecko.com   CORS *
//   4. Binance     data-api.binance.vision    CORS *
// One blocked source never kills the chart. The UI labels the
// actual source used and only errors if all four fail — no fake
// data, ever. Nothing here trades.

export const CHART_SOURCES = ["Kraken", "Coinbase", "CoinGecko", "Binance"];
export const CHART_SOURCE = CHART_SOURCES.join(" / ") + " public market data";

export const TRADE_PAIRS = [
  { symbol: "BTCUSDT", base: "BTC", quote: "USDT", name: "Bitcoin / USDT",
    kraken: "XBTUSD", coinbase: "BTC-USD", gecko: "bitcoin" },
  { symbol: "ETHUSDT", base: "ETH", quote: "USDT", name: "Ethereum / USDT",
    kraken: "ETHUSD", coinbase: "ETH-USD", gecko: "ethereum" },
  { symbol: "SOLUSDT", base: "SOL", quote: "USDT", name: "Solana / USDT",
    kraken: "SOLUSD", coinbase: "SOL-USD", gecko: "solana" },
  { symbol: "BNBUSDT", base: "BNB", quote: "USDT", name: "BNB / USDT",
    kraken: "BNBUSD", coinbase: "BNB-USD", gecko: "binancecoin" },
  { symbol: "USDCUSDT", base: "USDC", quote: "USDT", name: "USDC / USDT",
    kraken: "USDCUSD", coinbase: "USDC-USD", gecko: "usd-coin" },
];

export const TIMEFRAMES = ["1m", "5m", "15m", "1h", "4h", "1d"];
export const timeframeLabel = (tf) =>
  ({ "1h": "1H", "4h": "4H", "1d": "1D" }[tf] || tf);

const TF_MINUTES = { "1m": 1, "5m": 5, "15m": 15, "1h": 60, "4h": 240, "1d": 1440 };

function pairOf(symbol) {
  const pair = TRADE_PAIRS.find((p) => p.symbol === symbol);
  if (!pair) throw new Error(`Unknown pair ${symbol}`);
  return pair;
}
function checkTf(interval) {
  if (!TIMEFRAMES.includes(interval)) throw new Error(`Unknown timeframe ${interval}`);
}

/** Keep only sane candles, oldest first. */
function clean(candles) {
  return (candles || [])
    .filter((c) => [c.time, c.open, c.high, c.low, c.close].every(Number.isFinite)
      && c.close > 0 && c.high >= c.low)
    .map((c) => ({ ...c, volume: Number(c.volume) || 0 }))
    .sort((a, b) => a.time - b.time);
}

/* ---------------- Parsers (pure, unit-tested) ---------------- */

/** Kraken OHLC {error:[], result:{XXBTZUSD:[[t,o,h,l,c,vwap,vol,n]], last}} */
export function parseKrakenOhlc(data) {
  if (!data || (Array.isArray(data.error) && data.error.length) || !data.result) return [];
  const key = Object.keys(data.result).find((k) => k !== "last");
  const rows = key ? data.result[key] : [];
  if (!Array.isArray(rows)) return [];
  return clean(rows.map((r) => ({
    time: Number(r[0]) * 1000, open: Number(r[1]), high: Number(r[2]),
    low: Number(r[3]), close: Number(r[4]), volume: Number(r[6]),
  })));
}

/** Coinbase candles [[t, low, high, open, close, volume]] newest first. */
export function parseCoinbaseCandles(rows) {
  if (!Array.isArray(rows)) return [];
  return clean(rows.map((r) => ({
    time: Number(r[0]) * 1000, low: Number(r[1]), high: Number(r[2]),
    open: Number(r[3]), close: Number(r[4]), volume: Number(r[5]),
  })));
}

/** Binance klines [[t, o, h, l, c, v, ...]] */
export function parseKlines(rows) {
  if (!Array.isArray(rows)) return [];
  return clean(rows.map((r) => ({
    time: Number(r[0]), open: Number(r[1]), high: Number(r[2]),
    low: Number(r[3]), close: Number(r[4]), volume: Number(r[5]),
  })));
}

/** Merge candles into larger time buckets (Coinbase 1h -> 4h, Gecko points). */
export function aggregateCandles(candles, bucketMs) {
  const out = [];
  for (const c of clean(candles)) {
    const bucket = Math.floor(c.time / bucketMs) * bucketMs;
    const last = out[out.length - 1];
    if (!last || last.time !== bucket) out.push({ ...c, time: bucket });
    else {
      last.high = Math.max(last.high, c.high);
      last.low = Math.min(last.low, c.low);
      last.close = c.close;
      last.volume += c.volume;
    }
  }
  return out;
}

/** CoinGecko market_chart {prices:[[ms,price]], total_volumes:[[ms,vol]]} */
export function parseCoinGeckoMarketChart(data, interval) {
  checkTf(interval);
  const prices = Array.isArray(data?.prices) ? data.prices : [];
  const vols = new Map((Array.isArray(data?.total_volumes) ? data.total_volumes : [])
    .map(([t, v]) => [Number(t), Number(v) || 0]));
  const points = prices.map(([t, price]) => ({
    time: Number(t), open: Number(price), high: Number(price),
    low: Number(price), close: Number(price), volume: vols.get(Number(t)) || 0,
  }));
  return aggregateCandles(points, TF_MINUTES[interval] * 60000);
}

/* ---------------- Fetch with fallback ---------------- */

const TIMEOUT_MS = 6000;

async function getJson(fetchImpl, url) {
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), TIMEOUT_MS) : null;
  try {
    const res = await fetchImpl(url, {
      headers: { accept: "application/json" },
      ...(ctrl ? { signal: ctrl.signal } : {}),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const COINBASE_GRANULARITY = { "1m": 60, "5m": 300, "15m": 900, "1h": 3600, "4h": 3600, "1d": 86400 };
const GECKO_DAYS = { "1m": 1, "5m": 1, "15m": 1, "1h": 7, "4h": 30, "1d": 90 };

const SOURCES = [
  {
    name: "Kraken",
    async candles(pair, interval, fetchImpl, limit) {
      const data = await getJson(fetchImpl,
        `https://api.kraken.com/0/public/OHLC?pair=${pair.kraken}&interval=${TF_MINUTES[interval]}`);
      return parseKrakenOhlc(data).slice(-limit);
    },
    async ticker(pair, fetchImpl) {
      const d = await getJson(fetchImpl,
        `https://api.kraken.com/0/public/Ticker?pair=${pair.kraken}`);
      if (Array.isArray(d.error) && d.error.length) throw new Error(d.error.join(", "));
      const t = d.result[Object.keys(d.result)[0]];
      const last = Number(t.c[0]), open = Number(t.o);
      return { last, high: Number(t.h[1]), low: Number(t.l[1]),
        changePct: open > 0 ? ((last - open) / open) * 100 : NaN,
        volume: Number(t.v[1]), quoteVolume: Number(t.v[1]) * last };
    },
  },
  {
    name: "Coinbase",
    async candles(pair, interval, fetchImpl, limit) {
      const rows = await getJson(fetchImpl,
        `https://api.exchange.coinbase.com/products/${pair.coinbase}/candles?granularity=${COINBASE_GRANULARITY[interval]}`);
      let candles = parseCoinbaseCandles(rows);
      if (interval === "4h") candles = aggregateCandles(candles, 4 * 3600000);
      return candles.slice(-limit);
    },
    async ticker(pair, fetchImpl) {
      const d = await getJson(fetchImpl,
        `https://api.exchange.coinbase.com/products/${pair.coinbase}/stats`);
      const last = Number(d.last), open = Number(d.open);
      return { last, high: Number(d.high), low: Number(d.low),
        changePct: open > 0 ? ((last - open) / open) * 100 : NaN,
        volume: Number(d.volume), quoteVolume: Number(d.volume) * last };
    },
  },
  {
    name: "CoinGecko",
    async candles(pair, interval, fetchImpl, limit) {
      const data = await getJson(fetchImpl,
        `https://api.coingecko.com/api/v3/coins/${pair.gecko}/market_chart?vs_currency=usd&days=${GECKO_DAYS[interval]}`);
      return parseCoinGeckoMarketChart(data, interval).slice(-limit);
    },
    async ticker(pair, fetchImpl) {
      const d = await getJson(fetchImpl,
        `https://api.coingecko.com/api/v3/simple/price?ids=${pair.gecko}&vs_currencies=usd&include_24hr_change=true&include_24hr_vol=true`);
      const t = d?.[pair.gecko];
      if (!t || !Number.isFinite(t.usd)) throw new Error("CoinGecko ticker missing");
      return { last: Number(t.usd), high: NaN, low: NaN,
        changePct: Number(t.usd_24h_change), volume: NaN,
        quoteVolume: Number(t.usd_24h_vol) || NaN };
    },
  },
  {
    name: "Binance",
    async candles(pair, interval, fetchImpl, limit) {
      const rows = await getJson(fetchImpl,
        `https://data-api.binance.vision/api/v3/klines?symbol=${pair.symbol}&interval=${interval}&limit=${limit}`);
      return parseKlines(rows).slice(-limit);
    },
    async ticker(pair, fetchImpl) {
      const d = await getJson(fetchImpl,
        `https://data-api.binance.vision/api/v3/ticker/24hr?symbol=${pair.symbol}`);
      return { last: Number(d.lastPrice), high: Number(d.highPrice),
        low: Number(d.lowPrice), changePct: Number(d.priceChangePercent),
        volume: Number(d.volume), quoteVolume: Number(d.quoteVolume) };
    },
  },
];

/**
 * Candles + 24h ticker from the first source that answers.
 * Returns { candles, ticker, source }. Throws only if all fail,
 * naming every failure so the UI can show an honest error.
 */
export async function fetchChartData(symbol, interval, fetchImpl = globalThis.fetch, limit = 120) {
  const pair = pairOf(symbol);
  checkTf(interval);
  const failures = [];
  for (const source of SOURCES) {
    try {
      const candles = await source.candles(pair, interval, fetchImpl, limit);
      if (candles.length < 10) throw new Error("too few candles");
      let ticker = null;
      try { ticker = await source.ticker(pair, fetchImpl); } catch { /* candles still good */ }
      if (!ticker || !Number.isFinite(ticker.last)) {
        const last = candles[candles.length - 1];
        const dayAgo = candles.find((c) => c.time >= last.time - 86400000) || candles[0];
        ticker = {
          last: last.close,
          high: Math.max(...candles.map((c) => c.high)),
          low: Math.min(...candles.map((c) => c.low)),
          changePct: dayAgo.close > 0 ? ((last.close - dayAgo.close) / dayAgo.close) * 100 : NaN,
          volume: candles.reduce((a, c) => a + c.volume, 0),
          quoteVolume: NaN,
        };
      }
      return { candles, ticker, source: source.name };
    } catch (err) {
      failures.push(`${source.name}: ${err?.name === "AbortError" ? "timeout" : err.message}`);
    }
  }
  throw new Error(`All chart sources failed (${failures.join("; ")})`);
}

/** Candles only; array carries .source like before. */
export async function fetchCandles(symbol, interval, fetchImpl = globalThis.fetch, limit = 120) {
  const { candles, source } = await fetchChartData(symbol, interval, fetchImpl, limit);
  candles.source = source;
  return candles;
}

export async function fetchTicker24h(symbol, fetchImpl = globalThis.fetch) {
  const { ticker, source } = await fetchChartData(symbol, "1h", fetchImpl, 30);
  return { ...ticker, source };
}

const KRAKEN_RESULT_BASE = { XXBTZUSD:"BTC", XBTUSD:"BTC", XETHZUSD:"ETH", ETHUSD:"ETH", SOLUSD:"SOL", BNBUSD:"BNB", USDCUSD:"USDC" };
/** Parse Kraken multi-pair Ticker into { BTC:{usd,change24h}, ... }. Pure. */
export function parseKrakenTickers(data) {
  const out = {};
  if (!data || (Array.isArray(data.error) && data.error.length) || !data.result) return out;
  for (const [key, t] of Object.entries(data.result)) {
    const base = KRAKEN_RESULT_BASE[key];
    if (!base || !t?.c) continue;
    const last = Number(t.c[0]), open = Number(t.o);
    if (!Number.isFinite(last) || last <= 0) continue;
    out[base] = { usd: last, change24h: open > 0 ? ((last-open)/open)*100 : NaN,
      high: Number(t.h?.[1]), low: Number(t.l?.[1]), volume: Number(t.v?.[1]) };
  }
  return out;
}
/** Direction of a price tick for green/red flash. Pure. */
export function tickDirection(prev, next) {
  if (!Number.isFinite(prev) || !Number.isFinite(next) || prev === next) return "";
  return next > prev ? "up" : "down";
}
/**
 * Live prices in ONE request (Kraken multi-pair ticker) so the UI can
 * tick every second without hammering upstreams. Falls back to the
 * multi-source spot fetch. Returns { prices, source, at }.
 */
export async function fetchLivePrices(fetchImpl = globalThis.fetch) {
  try {
    const pairs = TRADE_PAIRS.map((x) => x.kraken).join(",");
    const data = await getJson(fetchImpl,
      `https://api.kraken.com/0/public/Ticker?pair=${pairs}`);
    const prices = parseKrakenTickers(data);
    if (Object.keys(prices).length >= 3) {
      prices.USDT = { usd: 1, change24h: 0 };
      prices.DAI = { usd: 1, change24h: 0 };
      return { prices, source: "Kraken", at: Date.now() };
    }
    throw new Error("too few tickers");
  } catch {
    const prices = await fetchSpotPrices(fetchImpl);
    return { prices, source: "OS Market API", at: Date.now() };
  }
}

/** Latest USD prices for home/agent: { BTC: {usd, change24h}, ... } via tickers. */
export async function fetchSpotPrices(fetchImpl = globalThis.fetch) {
  const out = {};
  await Promise.all(TRADE_PAIRS.map(async (pair) => {
    try {
      const { ticker } = await fetchChartData(pair.symbol, "1h", fetchImpl, 30);
      out[pair.base] = { usd: ticker.last, change24h: ticker.changePct };
    } catch { /* coin simply missing; UI shows $0.00 / — */ }
  }));
  out.USDT = { usd: 1, change24h: 0 };
  out.DAI = { usd: 1, change24h: 0 };
  return out;
}

/* ---------------- Indicators (pure) ---------------- */

export function sma(values, period) {
  const out = new Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

export function ema(values, period) {
  const out = new Array(values.length).fill(null);
  if (!values.length) return out;
  const k = 2 / (period + 1);
  let prev = values[0];
  out[0] = prev;
  for (let i = 1; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

export function rsi(closes, period = 14) {
  const out = new Array(closes.length).fill(null);
  if (closes.length <= period) return out;
  let gain = 0, loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = closes[i] - closes[i - 1];
    if (d > 0) gain += d; else loss -= d;
  }
  gain /= period; loss /= period;
  out[period] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  for (let i = period + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1];
    gain = (gain * (period - 1) + Math.max(d, 0)) / period;
    loss = (loss * (period - 1) + Math.max(-d, 0)) / period;
    out[i] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  }
  return out;
}

export function indicators(candles, params = {}) {
  const maPeriod = Math.min(100, Math.max(2, Number(params.maPeriod) || 20));
  const closes = (candles || []).map((c) => c.close);
  const ma = sma(closes, maPeriod);
  const emaLine = ema(closes, Math.max(2, Math.round(maPeriod / 2)));
  const rsiLine = rsi(closes, 14);
  const last = closes.length - 1;
  return {
    closes, ma, ema: emaLine, rsi: rsiLine, maPeriod,
    lastClose: last >= 0 ? closes[last] : null,
    lastMa: last >= 0 ? ma[last] : null,
    lastEma: last >= 0 ? emaLine[last] : null,
    lastRsi: last >= 0 ? rsiLine[last] : null,
  };
}

/**
 * Transparent rule-based chart reading (open source, no black box):
 * trend (EMA vs MA), price vs EMA, RSI zone. Returns a proposal
 * direction + score + reason keys the UI translates.
 */
export function analyzeChart(candles, pair, settings = {}) {
  const ind = indicators(candles, settings);
  const rsiLow = Number(settings.rsiOversold) || 30;
  const rsiHigh = Number(settings.rsiOverbought) || 70;
  const reasons = [];
  let score = 0;
  if (ind.lastEma != null && ind.lastMa != null) {
    if (ind.lastEma > ind.lastMa) { score += 2; reasons.push("emaAboveMa"); }
    else { score -= 2; reasons.push("emaBelowMa"); }
  }
  if (ind.lastClose != null && ind.lastEma != null) {
    if (ind.lastClose > ind.lastEma) { score += 1; reasons.push("priceAboveEma"); }
    else { score -= 1; reasons.push("priceBelowEma"); }
  }
  if (ind.lastRsi != null) {
    if (ind.lastRsi <= rsiLow) { score += 2; reasons.push("rsiOversold"); }
    else if (ind.lastRsi >= rsiHigh) { score -= 2; reasons.push("rsiOverbought"); }
    else reasons.push("rsiNeutral");
  }
  const action = score >= 3 ? "buy" : score <= -3 ? "sell" : "hold";
  return {
    action, score, reasons,
    symbol: pair?.symbol, base: pair?.base,
    priceUsd: ind.lastClose, rsi: ind.lastRsi,
    ma: ind.lastMa, ema: ind.lastEma,
  };
}

/** Home hero balance: always a dollar string, $0.00 when empty. */
export function formatUsdBalance(amount, priceUsd) {
  const value = Number(amount) * Number(priceUsd);
  const safe = Number.isFinite(value) && value > 0 ? value : 0;
  return "$" + safe.toLocaleString("en-US", {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
}

export function formatUsd(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  // Small tokens: 6-8 decimals so a 0.000001 move is visible.
  const a = Math.abs(n);
  const digits = a >= 1 ? 2 : a >= 0.01 ? 6 : 8;
  return "$" + n.toLocaleString("en-US", {
    minimumFractionDigits: digits, maximumFractionDigits: digits,
  });
}

/* ---------------- Live price stream (WebSocket) ----------------
 * Fastest public stream available: Kraken WS v2 ticker pushes on
 * every trade (~100ms granularity; exchanges publish nothing
 * faster, so true nanosecond data does not exist). Callers keep
 * the 1-second REST poll as fallback if the socket drops. */
export const KRAKEN_WS_URL = "wss://ws.kraken.com/v2";
const WS_BASE = { "BTC/USD":"BTC", "XBT/USD":"BTC", "ETH/USD":"ETH",
  "SOL/USD":"SOL", "BNB/USD":"BNB", "USDC/USD":"USDC" };
export const krakenWsSubscribe = () => JSON.stringify({
  method: "subscribe",
  params: { channel: "ticker",
    symbol: ["BTC/USD", "ETH/USD", "SOL/USD", "BNB/USD", "USDC/USD"] },
});
/** Parse one Kraken WS v2 message into { BTC:{usd,change24h}, ... }. Pure. */
export function parseKrakenWsTicker(msg) {
  const out = {};
  let data = msg;
  if (typeof msg === "string") { try { data = JSON.parse(msg); } catch { return out; } }
  if (!data || data.channel !== "ticker" || !Array.isArray(data.data)) return out;
  for (const row of data.data) {
    const base = WS_BASE[row?.symbol];
    const last = Number(row?.last);
    if (!base || !Number.isFinite(last) || last <= 0) continue;
    out[base] = { usd: last,
      change24h: Number.isFinite(Number(row.change_pct)) ? Number(row.change_pct) : NaN,
      high: Number(row.high), low: Number(row.low), volume: Number(row.volume) };
  }
  return out;
}
/**
 * Open the stream. onPrices(prices) per push; onDown() once when it
 * closes/errors so the caller can fall back to REST polling.
 * Returns a stop() function. WebSocketImpl injectable for tests.
 */
export function connectPriceStream(onPrices, onDown,
    WebSocketImpl = globalThis.WebSocket) {
  if (typeof WebSocketImpl !== "function") { onDown?.(); return () => {}; }
  let stopped = false, down = false;
  const ws = new WebSocketImpl(KRAKEN_WS_URL);
  const fail = () => { if (!stopped && !down) { down = true; onDown?.(); } };
  ws.onopen = () => { try { ws.send(krakenWsSubscribe()); } catch { fail(); } };
  ws.onmessage = (ev) => {
    const prices = parseKrakenWsTicker(ev?.data);
    if (Object.keys(prices).length) onPrices?.(prices);
  };
  ws.onerror = fail;
  ws.onclose = fail;
  return () => { stopped = true; try { ws.close(); } catch { /* already closed */ } };
}
