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
2. `PlateLookup.run` (src/plate-lookup.ts) checks `PlateCache` (src/plate-cache.ts) — JSON file `cache/<PLATE>.json` with `{cachedAt, data}`, TTL 24h.
3. On miss, sequentially/parallel:
   - `fetchInsurance` (cab.lt) FIRST — it yields the VIN.
   - then in parallel: `fetchVehicle` (eregitra.lt via Puppeteer) + `decodeVin` (api.auto.dev, only if VIN known).
   - then `findCarImage` (Wikipedia) using vehicleMake / vehicleCommercialName / vinDecode.vehicle.year.
4. Result = Regitra payload spread + `{vin, insurance:{found,insurerName,logo}, vinDecode, carImage, updatedAt}`. Cached only when the result has no `error` key.

Other endpoints: `POST /api/fetch-vehicle`, `POST /api/decode-vin`, `POST /api/fetch-insurance`; OpenAPI docs at `/api`. `GET /:plate` serves `public/index.html` (shareable URLs like `/HUD898`); static files via `@elysiajs/static`.

Frontend: `public/index.tsx` (~780 lines, single file, React 19 + Tailwind v4 + lucide-react), bundled by Bun's HTML import (`import indexHtml from '../public/index.html'`). It imports `PlateNumber` from `../src/` (shared validation). Uses pushState for `/<PLATE>` URLs.

### Context & Why

`PlateLookup` takes its sources via a `LookupSources` interface (dependency injection) so tests (src/plate-lookup.test.ts) stub all external calls. Every source failure except Regitra is swallowed (`.catch(() => null)`) so a partial result is still returned.

### Practical Impact

- Add new data sources by extending `LookupSources` and wiring them in src/index.ts.
- Insurance must run before Regitra/VIN decode because it supplies the VIN.
- Regitra errors come back as `{error, details}` objects (not thrown) → those results are not cached.
