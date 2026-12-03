# Project Memory Index

CarApi — Bun + Elysia API and React SPA for Lithuanian vehicle lookup by plate (insurance, registry, VIN, image).

## developer/ ([Topic Index](developer/INDEX.md))

- [preferences](developer/preferences.md) — Always use auto-memory; reply in Lithuanian. tags: workflow, language

## project/ ([Topic Index](project/INDEX.md))

- [architecture-overview](project/architecture-overview.md) — End-to-end plate lookup flow and module roles. tags: architecture, flow
- [tech-stack](project/tech-stack.md) — Bun/Elysia/React/Tailwind/Puppeteer, scripts, style. tags: stack, tooling
- [external-sources](project/external-sources.md) — cab.lt, eregitra.lt, auto.dev, Wikipedia integrations; cab.lt past-date query yields historical VIN; insurer contacts, first-seen date. tags: scraping, sources, vin
- [configuration](project/configuration.md) — Environment variables and defaults. tags: env
- [frontend-i18n](project/frontend-i18n.md) — EN/LT translations (vertimai tool format), language switcher, plural caveat. tags: i18n, frontend
- [deployment-server](project/deployment-server.md) — die.lt server via ssh root@, Dokploy-managed. tags: deploy, ssh
- [for-sale-banner](project/for-sale-banner.md) — Project is for sale; bilingual banner links to domreg.lt WHOIS contact. tags: business, frontend

## gotchas/ ([Topic Index](gotchas/INDEX.md))

- [regitra-worker](gotchas/regitra-worker.md) — Subprocess worker pitfalls; SIGTERM handling, Chrome process-group kill. tags: puppeteer, build, memory
- [frontend-car-image](gotchas/frontend-car-image.md) — Car photo only from server; Wikimedia 429 without User-Agent; generation via infobox production years + VIN model year. tags: wikipedia, frontend
- [cab-lt-rate-limit](gotchas/cab-lt-rate-limit.md) — cab.lt limits: 6/day/plate (insurance), 6/day/IP total (accident VIN check). tags: cab.lt, prod
- [dokploy-railpack-no-cache](gotchas/dokploy-railpack-no-cache.md) — Why prod moved from Railpack to the Dockerfile: no cache, leftover 7 GB builder, double image on disk. tags: dokploy, build, disk

## decisions/ ([Topic Index](decisions/INDEX.md))

- [build-bun-version-pinning](decisions/build-bun-version-pinning.md) — Bun pinned by Dockerfile FROM + package.json. tags: build, bun
- [plate-page-seo](decisions/plate-page-seo.md) — /:plate 404 for plates without data, per-plate title/canonical. tags: seo, google
- [crawlable-pages](decisions/crawlable-pages.md) — real HTML text on `/` and LT/EN answer pages, `/app-shell` split, llms.txt, /openapi.json, brand `car.coders.lt`. tags: seo, ai-crawlers
- [vin-decode-sources](decisions/vin-decode-sources.md) — permanent VIN cache, NHTSA first for NA-market VINs, auto.dev quota back-off. tags: vin, nhtsa
- [privacy-and-abuse-limits](decisions/privacy-and-abuse-limits.md) — GDPR hardening: disclaimer, privacy page, masked VIN, rate limit, Turnstile, cache purge. tags: gdpr, privacy, rate-limit
