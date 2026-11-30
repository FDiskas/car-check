# Gotchas Memory Index

- [regitra-worker](regitra-worker.md) — Puppeteer runs in a cwd-relative subprocess per request; stdout must be pure JSON; compiled binary still needs src/. tags: regitra, worker, build
- [frontend-car-image](frontend-car-image.md) — Car photo only from server; Wikimedia 429 without User-Agent; generation via infobox production years + VIN model year. tags: wikipedia, frontend
- [dokploy-railpack-no-cache](dokploy-railpack-no-cache.md) — Dokploy creates/removes a buildx builder per Railpack deploy → no cache, ~5 min redeploys; Dockerfile keeps cache. tags: dokploy, railpack, slow
- [cab-lt-rate-limit](cab-lt-rate-limit.md) — cab.lt limits: 6/day/plate (insurance), 6/day/IP total (accident VIN check). tags: cab.lt, rate-limit, prod
