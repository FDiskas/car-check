# Decisions Memory Index

- [build-bun-version-pinning](build-bun-version-pinning.md) — Bun pinned by Dockerfile `FROM oven/bun:1.4.5` + package.json; Dockerfile head shared byte-for-byte with screenshot repo (one Chrome on disk); Nixpacks/Railpack notes are history. tags: bun, build, dockerfile
- [plate-page-seo](plate-page-seo.md) — /:plate returns 404 unless the plate ever had data; per-plate title/canonical injected into self-fetched SPA shell; avoids cab.lt quota burn by Googlebot. tags: seo, google, 404
- [vin-decode-sources](vin-decode-sources.md) — VinDecoder: permanent per-VIN cache, NHTSA first for valid-check-digit (NA-market) VINs, then auto.dev with 429 back-off. tags: vin, auto.dev, nhtsa
- [crawlable-pages](crawlable-pages.md) — real HTML text on `/` and LT/EN answer pages, `/app-shell` split, llms.txt, /openapi.json, one brand `car.coders.lt`. tags: seo, ai-crawlers, brand
- [privacy-and-abuse-limits](privacy-and-abuse-limits.md) — disclaimer + privacy page, VIN masked in API, rate limits, optional Turnstile, cache purge, raw proxy endpoints removed. tags: gdpr, privacy, rate-limit
