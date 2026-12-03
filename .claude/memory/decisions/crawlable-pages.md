---
name: crawlable-pages
description: Why / and the answer pages carry real HTML text, how the shell is split (/app-shell), one brand name, llms.txt and /openapi.json.
keywords: [seo, ai-crawlers, llms-txt, openapi, brand, hreflang, json-ld, shell]
updated: 2026-12-03
---

### Rule / Fact

- The SPA is client-rendered, so crawlers that don't run JavaScript used to see an empty `<div id="root">`. Now the server adds crawlable HTML:
  - `/app-shell` is the raw Bun-bundled `public/index.html` (the only native HTML route). `fetchAppShell` reads it. `/` = `withHomeMeta` (src/home-page.ts: LT title/description/canonical, WebApplication JSON-LD, ~200 words of LT+EN text inside `#root`; React replaces it on start). Plate pages = `withPlateMeta`. `robots.txt` has `Disallow: /app-shell`.
  - `/lt/<slug>` and `/en/<slug>`: plain server-rendered answer pages (src/content-pages.ts, 4 topics × 2 languages) with FAQPage JSON-LD, hreflang alternates, listed in `sitemap.xml`, which holds only `/` and these pages. Explicit `/lt/:slug` and `/en/:slug` routes, not `/:lang/:slug`, which could shadow static files.
  - `/llms.txt` (src/llms-txt.ts) and `/openapi.json` → 308 to `/api/json` (Elysia's default spec path).
- One brand name: `SITE_NAME` = `car.coders.lt` (src/site.ts) in titles, `og:site_name`, JSON-LD and the header. "CarApi" is only the repo/package name now.
- The "No data stored" trust badge was false (results are cached up to 30 days, see [[plate-page-seo]]). It is now "Free, no sign-up" (`trustFree`), and the answer pages say results can be up to 30 days old.

### Context & Why

Without text in the HTML, AI assistants and crawlers that skip JavaScript could not describe or cite the service. Full SSR of lookup results stays rejected (it would burn cab.lt's 6/plate/day quota), so the answer pages are static texts and never call the registries.

### Practical Impact

- New answer page: add an LT and an EN entry with the same `key` to `CONTENT_PAGES`; sitemap, home links and llms.txt pick it up. Texts must stay true to what the lookup does (plate only, VIN found via CAB, accident count over 5 years, results up to 30 days old).
- Plate pages are NOT in `sitemap.xml` (removed 2026-12-03 at the developer's request): they come from visitors' lookups and a plate can identify a person. They still answer 200 with per-plate meta when someone opens the URL (see [[plate-page-seo]]), so since the same day they carry `<meta name="robots" content="noindex">` (`metaTags({ noindex })` in `withPlateMeta`). Plates already indexed drop out only after Google recrawls them; canonical and og tags stay for link previews.
- The API no longer returns the full VIN (masked, see [[privacy-and-abuse-limits]]). A privacy-policy page (`key: 'privacy'`) is in `CONTENT_PAGES`, so it is in the sitemap and listed on the home page.
