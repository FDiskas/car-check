---
name: configuration
description: Environment variables that configure CarApi.
keywords: [env, config, cache, ttl, concurrency, timeout, api-key]
updated: 2026-11-30
---

### Rule / Fact

| Env var | Default | Used in |
|---|---|---|
| `SITE_URL` | `https://car.coders.lt` | src/index.ts (canonical links on plate pages) |
| `PLATE_CACHE_DIR` | `cache` | src/index.ts |
| `PLATE_CACHE_TTL_MS` | 2592000000 (30 days) | src/index.ts (whole result per plate) |
| `VIN_CACHE_TTL_MS` | 365 days | src/index.ts (`<dir>/vin/<PLATE>.json`) |
| `ACCIDENT_CACHE_TTL_MS` | 30 days | src/index.ts (`<dir>/accidents/<VIN>.json`) |
| — | never expires | src/index.ts (`<dir>/vin-decode/<VIN>.json`, decoded VIN data) |
| `MAX_BROWSER_CONCURRENCY` | 2 | src/regitra-client.ts (semaphore) |
| `REGITRA_WORKER_TIMEOUT_MS` | 90000 | src/regitra-client.ts (kills worker) |
| `CONTACT_EMAIL` | none → domreg.lt contact form (`DOMAIN_CONTACT_URL`, src/legal.ts) | src/index.ts (privacy page `{contact}`) |
| `RATE_LIMIT_LOOKUPS_PER_HOUR` / `_ACCIDENTS_PER_HOUR` / `_PAGES_PER_HOUR` | 30 / 10 / 120 per visitor | src/index.ts (`RateLimiter`, in memory) |
| `CLIENT_IP_HEADER` | `cf-connecting-ip` | src/index.ts (visitor key; falls back to the socket address) |
| `TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY` | none → CAPTCHA off (both needed) | src/index.ts, src/turnstile.ts, public/captcha.ts |
| `AUTO_DEV_API_KEY` | none (VIN decode throws without it) | src/vin-decoder.ts |
| `PUPPETEER_EXECUTABLE_PATH` / `PUPPETEER_SKIP_DOWNLOAD` | set in devcontainer | Puppeteer |

### Context & Why

Env vars are read through src/env.ts (`envString` / `envNumber` / `envUrl`): empty or whitespace = unset → default; numbers must be positive and URLs parseable, otherwise default + console.warn (an empty `PLATE_CACHE_TTL_MS=` in Dokploy used to become 0 and disable the cache). `.env` files are git-ignored; `.env.example` (committed) lists every variable with its default; the auto.dev key must stay server-side (the server does the decoding; the browser never sees the key).

### Practical Impact

Without `AUTO_DEV_API_KEY` lookups still work but `vinDecode` is null and the car image search loses the year hint.

`PLATE_CACHE_TTL_MS` default raised from 24h to 30 days on 2026-11-30 at the developer's request: every fresh lookup costs one of CAB's 6/day/plate queries plus a Puppeteer run, and the 24h TTL let repeated KNS754 views exhaust the quota. Trade-off: insurance/inspection status shown may be up to a month old (the UI does not show the data age). A `PLATE_CACHE_TTL_MS` set in Dokploy env overrides this default.
