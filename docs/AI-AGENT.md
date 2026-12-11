# AI Wallet — a fully open-source agent

Most "AI wallets" are a black box: a closed model on someone else's
server decides, you cannot see why, and your data (and often your
keys' control) leaves your device. This one is the opposite.

**Every rule is visible. You own the agent and the keys. The community
can audit and improve everything.**

## What it is today (honest capabilities)

The AI Wallet assistant is a **data-analysis assistant**, not a hidden
language model. There is no LLM API key in this wallet, and we do not
pretend otherwise. What it does, it does with transparent rules you can
read in the source:

| Capability | Where the code lives |
|---|---|
| Chat interface + quick actions (Analyze BTC, Market mood, My portfolio, Find opportunities) | `src/main.js`, `src/aiwallet.js` |
| Question understanding (English + Bengali keywords) | `parseIntent()` in `src/aiwallet.js` |
| Token analysis cards: price, 24h change, RSI, trend, signal, risk score | `tokenAnalysis()` in `src/aiwallet.js` |
| Market mood across BTC/ETH/SOL/BNB | `marketMood()` in `src/aiwallet.js` |
| Portfolio summary from your real balances | `portfolioSummary()` in `src/aiwallet.js` |
| Strategy proposals (buy dips / sell rises / hold) with your limits | `analyze()` in `src/agent.js` |
| Live candlestick chart, MA/EMA/RSI, chart-reading proposals | `src/market.js` |
| Multi-source market data with fallback (Kraken → Coinbase → CoinGecko → Binance Vision) | `fetchChartData()` in `src/market.js` |
| Paper mode (practice balance, no real funds) | `applyPaperTrade()` in `src/agent.js` |
| Customization: theme, home layout, watchlist, agent parameters, export/import | `src/customize.js` |

Safety rules that never change:

- **The agent never trades by itself.** Every proposal needs your
  explicit confirmation.
- **Keys never leave the device.** Signing is local; there is no
  server, no custody, no tracking.
- **No profit is promised.** Analysis can be wrong; trading can lose
  money. The risk score is a heuristic, not a prediction.
- **No fake data.** If every public data source fails, the assistant
  says so instead of inventing numbers.
- **Live swap execution is not integrated yet.** In live mode a
  confirmed proposal is saved as an approved plan and no funds move.
  The UI says this plainly. Paper mode simulates trades locally.

## Customize everything yourself

Settings → Customize everything:

- **Accent color** (green, gold, blue, purple, rose, slate)
- **Home layout**: section order, show/hide Stablecoins and Crypto
- **Watchlist coins** (tap one to ask the assistant about it)
- **Agent parameters**: RSI oversold/overbought thresholds, MA period,
  EMA period, risk tolerance (caps the risk score of opportunities)
- **Strategy + limits**: conservative/balanced/aggressive, max per
  trade, max per day, allowed coins, paper mode
- **Avatar, language (17), custom tokens** — already built in
- **Export / import settings** as JSON (customization, agent limits,
  language — never your seed phrase or keys)

All settings are stored only in your browser's local storage.

## Update it yourself (open-source path)

You do not need anyone's permission to improve this agent:

1. **Fork** the repository on GitHub.
2. **Edit** the rules — they are small, readable modules:
   `src/aiwallet.js` (chat, analysis, mood, portfolio),
   `src/agent.js` (strategies, paper mode),
   `src/market.js` (data sources, indicators),
   `src/customize.js` (customization).
3. **Test**: `npm test` and `npm run build` must pass.
4. **Pull request**: send it back so everyone benefits, or keep your
   own fork forever — the MIT license allows both.

## Roadmap (not built yet — stated honestly)

- **Real swap execution** (e.g. DEX aggregator on EVM) with approval,
  slippage protection and the same confirm-every-trade rule.
- **Optional LLM plug-in with your own API key**: bring your own key,
  stored locally, so chat answers can use a real language model while
  the transparent rule engine still guards every trade.
- More data sources, more indicators, community strategies as
  importable JSON.

Until those land, what you have is exactly what this document says:
a transparent, customizable, open-source analysis assistant that
proposes — and you decide.
