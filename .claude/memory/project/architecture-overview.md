---
name: architecture-overview
description: CarApi request flow — Elysia server, PlateLookup orchestrator, file cache, Regitra subprocess worker, React SPA.
keywords: [architecture, elysia, plate-lookup, cache, worker, spa, flow]
updated: 2026-10-24
---

### Rule / Fact

CarApi (package name `car`) is a single Bun process serving both the JSON API and a React SPA, looking up Lithuanian vehicles by plate number.

Request flow for `GET /api/plate/:plateNo` (the main endpoint the UI uses):
1. `PlateNumber.tryParse` (src/plate-number.ts) normalizes (strip spaces/dashes, uppercase) and validates against LT plate regex → 400 if invalid. `PlateNumber` is a value object; the validated value is also used as the cache file name.
2. `PlateLookup.run` (src/plate-lookup.ts) checks `caches.results` — a `PlateCache` (src/plate-cache.ts) JSON file `cache/<PLATE>.json` with `{cachedAt, data}`, TTL 30 days (was 24h until 2026-11-30). `LookupCaches` also holds `vins` (plate → `KnownVin`, 1 year).
3. On miss, sequentially/parallel:
   - `fetchInsurance` (cab.lt) FIRST — it yields the VIN. Without a VIN, `resolveVin` uses the remembered VIN. If CAB answered `PolicyNotFoundError` (no policy), it probes policies 90/365/1095 days back. A negative result (`vin: null`) blocks re-probing for 1 day.
   - then in parallel: `fetchVehicle` (eregitra.lt via Puppeteer) + `decodeVin` (api.auto.dev, only if VIN known)
   - then `findCarImage` (Wikipedia) using vehicleMake / vehicleCommercialName / vinDecode.vehicle.year.
4. Result = Regitra payload spread + `{vin, insurance:{found,checked,insurerName,logo,policyNo,contractNo,contact,error,lastKnown}, vinDecode, carImage, updatedAt}`. `accidents` (an `AccidentStatus`: done/queued/none) is attached on every read from `AccidentChecker.status`, never stored in the result cache, and never queries CAB. Cached only when there is no `error` key and `insurance.checked` is true. When CAB failed (e.g. rate limit), the result is not cached.

Accident history is on demand. `POST /api/plate/:plateNo/accidents` accepts only plates whose VIN is in the `vins` cache (`PlateLookup.knownVin`), so arbitrary VINs cannot burn the 6/day CAB quota. It goes through `AccidentChecker.check`: cache → CAB → queue on the daily limit. Results are cached 30 days per VIN in `cache/accidents/` and shared by all users.

Public API: `GET /api/plate/:plateNo`, `POST /api/plate/:plateNo/accidents`, `GET /api/config` (Turnstile site key); OpenAPI docs at `/api`. The raw proxies `POST /api/fetch-vehicle`, `/api/decode-vin`, `/api/fetch-insurance` were removed 2026-12-03 (see [privacy-and-abuse-limits](../decisions/privacy-and-abuse-limits.md)). `GET /:plate` serves the SPA shell (shareable URLs like `/HUD898`) — see [plate-page-seo](../decisions/plate-page-seo.md): 200 + per-plate title/description/canonical only if the results cache ever held a vehicle, otherwise 404 with the same HTML. `GET /` serves `public/index.html` (HTML bundle); static files via `@elysiajs/static`.

Frontend: `public/index.tsx` (~780 lines, single file, React 19 + Tailwind v4 + lucide-react), bundled by Bun's HTML import (`import indexHtml from '../public/index.html'`). It imports `PlateNumber` from `../src/` (shared validation). Uses pushState for `/<PLATE>` URLs.

### Context & Why

`PlateLookup` takes its sources via a `LookupSources` interface (dependency injection) so tests (src/plate-lookup.test.ts) stub all external calls. Every source failure except Regitra is swallowed (`.catch(() => null)`) so a partial result is still returned.

### Practical Impact

- Add new data sources by extending `LookupSources` and wiring them in src/index.ts.
- Insurance must run before Regitra/VIN decode because it supplies the VIN.
- Regitra errors come back as `{error, details}` objects (not thrown) → those results are not cached.
