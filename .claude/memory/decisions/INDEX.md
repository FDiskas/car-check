# Decisions Memory Index

- [build-bun-version-pinning](build-bun-version-pinning.md) — Nixpacks can't pin bun via package.json; Railpack honours packageManager/engines.bun and auto-installs puppeteer libs; Dokploy default Railpack 0.15.4 breaks on trixie → set ≥0.40.1. tags: nixpacks, railpack, bun, build
- [plate-page-seo](plate-page-seo.md) — /:plate returns 404 unless the plate ever had data; per-plate title/canonical injected into self-fetched SPA shell; avoids cab.lt quota burn by Googlebot. tags: seo, google, 404
- [vin-decode-sources](vin-decode-sources.md) — VinDecoder: permanent per-VIN cache, NHTSA first for valid-check-digit (NA-market) VINs, then auto.dev with 429 back-off. tags: vin, auto.dev, nhtsa
