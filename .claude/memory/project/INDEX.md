# Project Memory Index

- [architecture-overview](architecture-overview.md) — Request flow: PlateNumber → PlateLookup → file cache → cab.lt → Regitra + VIN decode → Wikipedia image; React SPA. tags: architecture, flow, cache, spa
- [tech-stack](tech-stack.md) — Bun, Elysia, React 19, Tailwind v4, Puppeteer stealth, bun test, prettier style, unused deps. tags: bun, elysia, react, tooling
- [external-sources](external-sources.md) — How cab.lt, eregitra.lt, api.auto.dev and Wikipedia are accessed; cab.lt past-date query yields historical VIN; insurer contacts, first-seen date. tags: scraping, recaptcha, vin, insurance
- [configuration](configuration.md) — Env vars: cache dir/TTL, browser concurrency, worker timeout, AUTO_DEV_API_KEY. tags: env, config
- [deployment-server](deployment-server.md) — die.lt: ssh root@, Dokploy + Docker Swarm + Traefik + CrowdSec; car app = vibe-car-lqcpws (car.coders.lt). tags: deploy, ssh, dokploy
- [frontend-i18n](frontend-i18n.md) — EN/LT UI via vertimai-format public/i18n/translations.json; in-place translate + App language state; LT plural caveat. tags: i18n, frontend, lithuanian
- [for-sale-banner](for-sale-banner.md) — Project is for sale; bilingual banner above the header links to the domreg.lt WHOIS contact form. tags: business, frontend, i18n
