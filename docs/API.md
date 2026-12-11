# OS Market API

Our own market-data API. Other apps integrate against **this**
contract — not against each exchange. Raw prices are aggregated
from public exchange endpoints (Kraken, Coinbase, CoinGecko,
Binance Vision), normalized to one format, cached, and served
with the actual upstream source labeled in every response.
No API key, no tracking, no fake data: if every upstream fails,
the API returns an honest `502` instead of invented numbers.

## Run it yourself

```bash
npm run api            # PORT=8787 by default
curl "http://localhost:8787/v1/candles?symbol=BTCUSDT&interval=15m&limit=120"
```

Or use it in-process (the wallet does):

```js
import { createMarketApi } from "./src/market-api.js";
const api = createMarketApi();
const { data, meta } = await api.candles("BTCUSDT", "15m");
```

## Endpoints

| Endpoint | Description |
|---|---|
| `GET /v1` | Endpoint index |
| `GET /v1/health` | Status, cache size, upstreams |
| `GET /v1/pairs` | Supported pairs + intervals |
| `GET /v1/candles?symbol=&interval=&limit=` | Candles + 24h ticker |
| `GET /v1/ticker?symbol=` | 24h ticker |
| `GET /v1/prices` | Spot USD prices, all coins |
| `GET /v1/analysis?symbol=&interval=` | RSI/MA/EMA + open-source signal |

Symbols: `BTCUSDT`, `ETHUSDT`, `SOLUSDT`, `BNBUSDT`, `USDCUSDT`.
Intervals: `1m`, `5m`, `15m`, `1h`, `4h`, `1d`. Limit: 10–500.

## Response shape

```json
{
  "ok": true,
  "api": "OS Market API",
  "version": "v1",
  "data": {
    "symbol": "BTCUSDT",
    "interval": "15m",
    "candles": [
      { "time": 1733702400000, "open": 97000, "high": 97500,
        "low": 96800, "close": 97250, "volume": 123.4 }
    ],
    "ticker": { "last": 97250, "high": 98000, "low": 96000,
                "changePct": 1.2, "volume": 15000, "quoteVolume": 1.4e9 }
  },
  "meta": { "generatedAt": "…", "source": "Kraken",
            "cache": "miss", "ageMs": 0 }
}
```

Errors: `{ "ok": false, "error": { "code": "unknown_symbol", "message": "…" } }`
with HTTP 400/404 for bad input and 502 when all upstreams fail.

## Caching

Candles 15s, ticker 10s, prices 20s (configurable). Concurrent
identical requests are de-duplicated. If a refresh fails, the
last good response is served for up to 5 minutes, labeled
`"cache": "stale"` — real data, honestly labeled, never invented.

## Honest limits

- Upstream data is public exchange data; we aggregate and
  normalize it, we do not create prices.
- Free upstreams rate-limit; caching keeps usage polite.
- Analysis signals are transparent open-source rules
  (`src/market.js`), not financial advice and not a promise.
