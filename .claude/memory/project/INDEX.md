# Project Memory Index

- [architecture-overview](architecture-overview.md) — Request flow: PlateNumber → PlateLookup → file cache → cab.lt → Regitra + VIN decode → Wikipedia image; React SPA. tags: architecture, flow, cache, spa
- [tech-stack](tech-stack.md) — Bun, Elysia, React 19, Tailwind v4, Puppeteer stealth, bun test, prettier style, unused deps. tags: bun, elysia, react, tooling
- [external-sources](external-sources.md) — How cab.lt, eregitra.lt, api.auto.dev and Wikipedia are accessed. tags: scraping, recaptcha, vin, insurance
- [configuration](configuration.md) — Env vars: cache dir/TTL, browser concurrency, worker timeout, AUTO_DEV_API_KEY. tags: env, config
- [deployment-server](deployment-server.md) — die.lt: ssh root@, Dokploy + Docker Swarm + Traefik + CrowdSec; car app = vibe-car-lqcpws (car.coders.lt). tags: deploy, ssh, dokploy
