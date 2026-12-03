---
name: privacy-and-abuse-limits
description: GDPR hardening done 2026-12-03 - disclaimer, privacy page, masked VIN, rate limits, optional Turnstile, cache purge, removed raw proxy endpoints.
keywords: [gdpr, bdar, privacy, vin, rate-limit, turnstile, captcha, retention, disclaimer]
updated: 2026-12-03
---

### Rule / Fact

- **Disclaimer** ("neoficialus, nesusijęs su VĮ Regitra ir CAB, duomenys informaciniai"): translation key `disclaimerUnofficial` in public/i18n/translations.json, the single source. src/legal.ts re-exports it for server pages. Shown in the SPA footer, `/` static text and the footer of every `/lt|en/<slug>` page.
- **Privacy policy**: `key: 'privacy'` entry in `CONTENT_PAGES` (`/lt/privatumo-politika`, `/en/privacy-policy`, slugs in src/legal.ts). `{contact}` in its texts is filled at render time from `CONTACT_EMAIL`, else the domreg.lt contact form. The text states real retention (30 days result, 365 days plate-to-VIN, 30 days accidents, no limit for decoded VIN specs) and does NOT claim zero retention, because the caches are what protect cab.lt's quota. Keep the text in line with the TTL env vars.
- **VIN hidden**: `redactVins` (src/privacy.ts) masks every 17-character VIN token in API responses to its first 3 characters; the full VIN stays in the server caches. The SPA no longer copies the VIN for the cab.lt fallback link and the calendar event has no VIN.
- **Rate limiting**: in-memory fixed window per visitor (`RateLimiter`, src/rate-limiter.ts), keyed by `CLIENT_IP_HEADER` (default `cf-connecting-ip`) else the socket address. Lookup 30/h, accidents 10/h, plate pages 120/h. 429 + Retry-After. Nothing is persisted.
- **CAPTCHA**: Cloudflare Turnstile, off until both `TURNSTILE_*` keys are set. The SPA fetches the site key from `/api/config`, runs an `interaction-only` widget per request and sends `X-Turnstile-Token`; the server verifies it (src/turnstile.ts, fails closed) on `/api/plate/:plateNo` and the accidents POST, after the rate limit.
- **Retention is enforced**: `PlateCache.purgeExpired` runs at start and every 6 hours for the results, vin and accidents caches (not vin-decode).
- **Removed**: `POST /api/fetch-vehicle`, `/api/decode-vin`, `/api/fetch-insurance`. The SPA never used them; they bypassed the cache and quota guard, accepted arbitrary VINs and returned the VIN.
- The accident log line no longer contains the plate.
- **Terms notice**: `TermsGate` in public/index.tsx is a modal shown at the start of every visit (state in `sessionStorage.termsAccepted`, so a new tab or browser session asks again, a reload does not). The page behind it is `inert`, and the deep-link lookup (`/HUD898`) waits until it is accepted. Its three points (disclaimer, data flow and 30-day storage, lawful use only) must stay in line with the privacy page. Only the SPA is gated; server pages and crawlers are not. To remember the choice for longer, use `localStorage`.

### Context & Why

Plates and VINs can identify a person, and an open lookup API can be scraped into a copy of Regitra/CAB data. Rate limits plus CAPTCHA make scraping expensive; masking the VIN and deleting stale cache keeps personal data minimal.

### Practical Impact

- Behind Cloudflare, `CF-Connecting-IP` must reach the app, otherwise all visitors share one allowance.
- Fonts: Manrope and JetBrains Mono (both OFL) are self-hosted via `@fontsource/*` npm packages imported in public/index.tsx (latin + latin-ext for Lithuanian letters); Bun inlines them into the CSS. `.font-display` is Manrope (heaviest weight 800); Cabinet Grotesk (ITF licence, Fontshare CDN) was dropped 2026-12-03 because self-hosting it from this public repo may count as redistribution. The only third-party asset left is the hero image from pokaimg.me, disclosed in the privacy text.
- Legal identity of the controller is not named in the policy, only a contact. The text is not legally reviewed.
