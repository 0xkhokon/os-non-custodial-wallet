import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AGENT_COINS, sanitizeAgentSettings, analyze, fetchPrices,
  defaultPaper, applyPaperTrade,
} from "../src/agent.js";

const prices = {
  USDT: { usd: 1, change24h: 0 }, USDC: { usd: 1, change24h: 0 },
  BTC: { usd: 100000, change24h: -7 },   // dip
  ETH: { usd: 3000, change24h: 9 },      // rise
  SOL: { usd: 200, change24h: 1 },       // hold
  BNB: { usd: 600, change24h: -3 },      // dip only when aggressive
};

test("settings are sanitized and clamped", () => {
  const s = sanitizeAgentSettings({
    strategy: "yolo", maxPerTradeUsd: -5, maxDailyUsd: 99999999,
    allowed: ["BTC", "FAKE", "BTC"], paperMode: false,
  });
  assert.equal(s.strategy, "balanced");
  assert.equal(s.maxPerTradeUsd, 1);
  assert.equal(s.maxDailyUsd, 1000000);
  assert.deepEqual(s.allowed, ["BTC"]);
  assert.equal(s.paperMode, false);
});

test("agent proposes buy on dip, sell on rise, hold otherwise", () => {
  const out = analyze(prices, { strategy: "balanced", maxPerTradeUsd: 100, maxDailyUsd: 500, allowed: ["USDT", "BTC", "ETH", "SOL", "BNB"] });
  const by = Object.fromEntries(out.map((p) => [p.coin, p]));
  assert.equal(by.BTC.action, "buy");
  assert.equal(by.ETH.action, "sell");
  assert.equal(by.SOL.action, "hold");
  assert.equal(by.BNB.action, "hold"); // -3% is not a balanced dip
  assert.ok(by.BTC.amountUsd <= 100);
  assert.ok(by.BTC.estReceive > 0);
});

test("daily limit caps total proposed amount", () => {
  const out = analyze(prices, { strategy: "aggressive", maxPerTradeUsd: 100, maxDailyUsd: 120, allowed: ["USDT", "BTC", "ETH", "BNB"] });
  const total = out.reduce((a, p) => a + p.amountUsd, 0);
  assert.ok(total <= 120, `total ${total}`);
});

test("disallowed coins are never proposed", () => {
  const out = analyze(prices, { strategy: "aggressive", maxPerTradeUsd: 100, maxDailyUsd: 500, allowed: ["USDT", "ETH"] });
  assert.deepEqual(out.map((p) => p.coin), ["ETH"]);
});

test("paper trade moves practice balances only", () => {
  const proposal = analyze(prices, { strategy: "balanced", maxPerTradeUsd: 100, maxDailyUsd: 500, allowed: ["USDT", "BTC"] })[0];
  const paper = applyPaperTrade(defaultPaper(), proposal);
  assert.ok(paper.balances.USDT < 1000);
  assert.ok(paper.balances.BTC > 0);
  assert.equal(paper.history[0].paper, true);
  assert.throws(() => applyPaperTrade({ balances: {}, history: [] }, proposal));
});

test("fetchPrices parses CoinGecko and fails honestly", async () => {
  const ok = async () => ({
    ok: true,
    json: async () => ({ bitcoin: { usd: 100000, usd_24h_change: -7 }, tether: { usd: 1 } }),
  });
  const p = await fetchPrices(ok);
  assert.equal(p.BTC.usd, 100000);
  assert.equal(p.BTC.change24h, -7);
  await assert.rejects(() => fetchPrices(async () => ({ ok: false, status: 429 })));
});

test("coin list includes stablecoins and majors", () => {
  const symbols = AGENT_COINS.map((c) => c.symbol);
  for (const s of ["USDT", "USDC", "DAI", "BTC", "ETH", "SOL", "BNB"]) {
    assert.ok(symbols.includes(s), s);
  }
});
