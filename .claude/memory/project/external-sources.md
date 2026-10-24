---
name: external-sources
description: The four external data sources (cab.lt, eregitra.lt, api.auto.dev, Wikipedia) and how each is accessed.
keywords: [cab.lt, eregitra, regitra, auto.dev, vin, wikipedia, insurance, scraping, recaptcha]
updated: 2026-10-24
---

### Rule / Fact

| Source | File | Access method | Gives |
|---|---|---|---|
| cab.lt (insurance bureau) | src/insurance-client.ts | Plain fetch: GET page → regex `var dropParam = {...}` for WP nonce → POST `wp-admin/admin-ajax.php` `action=handle_get_insurance` | policy, insurer name/logo, **VIN** |
| eregitra.lt (vehicle registry) | src/regitra-client.ts + src/regitra-worker.ts | Headless Puppeteer+stealth loads page, executes invisible reCAPTCHA v3 (site key in src/config.ts), copies cookies, then Bun `fetch` POST to `clients-self-service-backend/public/vehicle/registration-data` | registration, make/model, technical inspection, civil insurance |
| api.auto.dev | src/vin-decoder.ts | GET `/vin/<VIN>?apiKey=` — needs `AUTO_DEV_API_KEY`; strips api/links/photos/etc. from response | decoded vehicle incl. `vehicle.year` |
| Wikipedia API | src/car-image-finder.ts | search (srlimit 5) → `rankCandidates` scoring (model token ×3, make 2, year 2/1) → pageimages thumbnail 1200px | `carImage {src,pageUrl}` |

### Context & Why

These are public Lithuanian web services with no official API; the integrations are reverse-engineered and fragile (bot detection, nonce, reCAPTCHA). Regitra is the only source needing a real browser.

### Practical Impact

If lookups break, first suspect upstream HTML/JS changes: cab.lt `dropParam` block, eregitra reCAPTCHA site key / endpoint, or the browser UA (Chrome 131 Windows, in src/config.ts).
