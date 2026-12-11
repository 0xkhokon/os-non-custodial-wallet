// OS Market API server — self-host our market API for any app.
//   npm run api            (PORT env, default 8787)
//   curl localhost:8787/v1/candles?symbol=BTCUSDT\&interval=15m
// Aggregates public exchange data server-side, caches it, and
// serves one stable JSON contract. No keys, no tracking.
import { createServer } from "node:http";
import { handleMarketApiRequest } from "../src/market-api.js";

const port = Number(process.env.PORT) || 8787;

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const { status, body } = await handleMarketApiRequest(url.pathname, url.searchParams);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "access-control-allow-origin": "*",
    "cache-control": "public, max-age=10",
  });
  res.end(JSON.stringify(body));
});

server.listen(port, () => {
  console.log(`OS Market API listening on http://localhost:${port}/v1`);
});
