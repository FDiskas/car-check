---
name: configuration
description: Environment variables that configure CarApi.
keywords: [env, config, cache, ttl, concurrency, timeout, api-key]
updated: 2026-10-24
---

### Rule / Fact

| Env var | Default | Used in |
|---|---|---|
| `SITE_URL` | `https://car.coders.lt` | src/index.ts (canonical links on plate pages) |
| `PLATE_CACHE_DIR` | `cache` | src/index.ts |
| `PLATE_CACHE_TTL_MS` | 86400000 (24h) | src/index.ts (whole result per plate) |
| `VIN_CACHE_TTL_MS` | 365 days | src/index.ts (`<dir>/vin/<PLATE>.json`) |
| `ACCIDENT_CACHE_TTL_MS` | 30 days | src/index.ts (`<dir>/accidents/<VIN>.json`) |
| — | never expires | src/index.ts (`<dir>/vin-decode/<VIN>.json`, decoded VIN data) |
| `MAX_BROWSER_CONCURRENCY` | 2 | src/regitra-client.ts (semaphore) |
| `REGITRA_WORKER_TIMEOUT_MS` | 90000 | src/regitra-client.ts (kills worker) |
| `AUTO_DEV_API_KEY` | none (VIN decode throws without it) | src/vin-decoder.ts |
| `PUPPETEER_EXECUTABLE_PATH` / `PUPPETEER_SKIP_DOWNLOAD` | set in devcontainer | Puppeteer |

### Context & Why

Env vars are read through src/env.ts (`envString` / `envNumber` / `envUrl`): empty or whitespace = unset → default; numbers must be positive and URLs parseable, otherwise default + console.warn (an empty `PLATE_CACHE_TTL_MS=` in Dokploy used to become 0 and disable the cache). `.env` files are git-ignored; `.env.example` (committed) lists every variable with its default; the auto.dev key must stay server-side (that is why `/api/decode-vin` proxies it).

### Practical Impact

Without `AUTO_DEV_API_KEY` lookups still work but `vinDecode` is null and the car image search loses the year hint.
