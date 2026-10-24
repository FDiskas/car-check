# Gotchas Memory Index

- [regitra-worker](regitra-worker.md) — Puppeteer runs in a cwd-relative subprocess per request; stdout must be pure JSON; compiled binary still needs src/. tags: regitra, worker, build
- [frontend-car-image](frontend-car-image.md) — UI re-fetches Wikipedia image itself instead of using server carImage. tags: frontend, wikipedia, duplicate
- [dokploy-railpack-no-cache](dokploy-railpack-no-cache.md) — Dokploy creates/removes a buildx builder per Railpack deploy → no cache, ~5 min redeploys; Dockerfile keeps cache. tags: dokploy, railpack, slow
- [cab-lt-rate-limit](cab-lt-rate-limit.md) — cab.lt: max 6 queries/plate/day per IP → no VIN → Regitra skipped; exact error in insurance.error. tags: cab.lt, rate-limit, prod
