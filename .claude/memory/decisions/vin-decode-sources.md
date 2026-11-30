---
name: vin-decode-sources
description: VinDecoder order — permanent per-VIN cache, NHTSA first only for VINs with a valid check digit, then auto.dev with quota back-off.
keywords: [vin, auto.dev, nhtsa, vpic, quota, 429, check-digit, cache]
updated: 2026-11-30
---

### Rule / Fact

`VinDecoder.decode` (src/vin-decoder.ts): `cache/vin-decode/<VIN>.json` (TTL = infinity) → NHTSA vPIC if `hasValidCheckDigit(vin)` and it knows the model → auto.dev unless blocked after a 429. Failures are not cached; `PlateLookup` swallows them (`vinDecode: null`).

### Context & Why

On 2026-11-30 auto.dev returned 429 "Monthly quota of 1000 requests exceeded (free tier)"; the next plan is $299/month. Results were re-decoded each time the 24h result cache expired, burning the quota on the same cars. The developer asked for a permanent VIN cache and the US decoder before auto.dev.

The 9th-position check digit is mandatory only for the North American market. EU VINs mostly fail it (the Subaru JF1…, Audi WAUZZZ… and EU BMW samples all failed), so it's how we tell, without a request, that NHTSA may know the car. NHTSA returns only make + year for EU-market VINs, so we don't ask it for those.

### Practical Impact

- European-market cars still depend on auto.dev; while its quota is out, they get no engine/transmission/trim. Year for the image search falls back to Regitra dates / VIN model-year code (see [[frontend-car-image]]).
- The quota block is in memory: each restart costs at most one wasted auto.dev call.
- A wrong cached decode stays forever; delete its file in `cache/vin-decode/` to retry.
