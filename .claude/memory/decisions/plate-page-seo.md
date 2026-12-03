---
name: plate-page-seo
description: Why GET /:plate returns 404 for plates without data and how the SPA shell gets per-plate meta tags.
keywords: [seo, google, search-console, canonical, 404, spa, html-bundle]
updated: 2026-11-30
---

### Rule / Fact

`GET /:plate` never calls external sources. It reads `PlateLookup.knownVehicle` (results cache via `PlateCache.getIgnoringExpiry`, any age):
- vehicle known → 200 + `withPlateMeta` (src/plate-page.ts) injects `<title>`, `meta description`, `<link rel="canonical">` (from `SITE_URL`), Open Graph tags and `og:image` = cached `carImage.src` (omitted without a photo);
- invalid plate or no vehicle → 404 with the unchanged SPA HTML (people still get the working UI; the client lookup runs as before).

The shell HTML is read by self-fetching `/` (`fetchAppShell` in src/index.ts), because Bun bundles an HTML import only when it is a native route — a handler can't get the built HTML otherwise.

### Context & Why

Google Search Console (2026-11-28) flagged BT4E, BS92P, 1114B as "Duplicate without user-selected canonical": every plate URL served identical HTML (title `CarApi`, status 200), and plates without data rendered the same error box. A full lookup on HTML requests was rejected: Googlebot crawls would burn cab.lt's 6/day/plate quota and launch Puppeteer.

### Practical Impact

- Update 2026-12-03: plate pages are no longer listed in `sitemap.xml` (privacy); see [[crawlable-pages]]. `PlateLookup.knownPlates` was removed with it, and plate pages now carry `noindex` (the 200/404 split and the canonical stay).

- Since 2026-12-03 expired cache files are deleted (see [[privacy-and-abuse-limits]]), so a plate page flips to 404 once its entry is purged, until someone looks the plate up again. The expiry-ignoring read still covers the gap between TTL end and the next purge. Originally the read mattered: with a finite TTL, a valid car would otherwise flip to 404 once the TTL passes after its lookup and drop out of the index.
- A plate gets 200 only after someone looked it up successfully at least once.
- The client never changes `document.title`, so the server-set title stays.
