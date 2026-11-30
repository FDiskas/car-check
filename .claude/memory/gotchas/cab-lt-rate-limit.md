---
name: cab-lt-rate-limit
description: cab.lt limits insurance checks to 6 per plate per day per IP, and accident (VIN) checks to 6 per day per IP in total; when exceeded, lookups lose the VIN or the accident history.
keywords: [cab.lt, rate-limit, insurance, vin, regitra, 400, cache, prod, volume]
updated: 2026-10-24
---

### Rule / Fact

- cab.lt `handle_get_insurance` limits one source IP to **6 queries per plate per day**. Over the limit it answers HTTP 200 with `{"data":{"main":{"code":"3","error":"the same host is quering for the same car more than 6 times a day"}}}`.
- `insurance-client.ts` surfaces `data.main.error` as the thrown message. `PlateLookup` puts it into `insurance.error`, and the UI warning toast shows it.
- Without insurance and without a remembered VIN there is no VIN. Regitra `registration-data` called with `vin: ""` returns **HTTP 400**, so `PlateLookup` skips Regitra when the VIN is empty. It returns `error: "Vehicle registration lookup skipped: VIN unknown"`, with the insurance error as `details`.
- Results that contain `error` are not cached, so every retry burns another cab.lt query.
- In prod, `cache/` lives inside the container filesystem and is wiped on every redeploy unless `PLATE_CACHE_DIR` points at the Dokploy volume (`car-cache` is mounted at `/data`, see [[deployment-server]]).

- The accident check `handle_get_vin` has a separate, harsher limit: **6 checks per day per IP across all VINs** (page text: "Tas pats vartotojas gali pateikti ne daugiau kaip 6 užklausas per parą"). Over the limit it answers `status: "0"`, `rsp.code: "-6"`. Prod can therefore check only ~6 new VINs a day. That is why accident checks run only on request (`POST /api/plate/:plate/accidents`) through `AccidentChecker` (src/accident-checker.ts). On `DailyLimitError` it blocks CAB calls for 3h and queues the VIN in `cache/accident-queue.json`. A 30-min timer in src/index.ts runs `processQueue`. When even the queue is blocked, the UI offers a "Check on cab.lt" link that copies the VIN.

### Context & Why

On 2026-10-24, repeated KNS754 test lookups from the die.lt server IP during deploy debugging exhausted the daily quota. Prod showed no data while local dev, on a different IP, kept working.

### Practical Impact

- If prod shows `insurance.error` containing "more than 6 times a day", this limit is the cause. It resets daily.
- Avoid repeated test lookups of the same plate from prod. Never test the accident check against live cab.lt casually; every call burns one of the IP's 6 daily checks.
- The VIN cache (`cache/vin/`) lets Regitra and accident lookups proceed even while CAB is rate-limiting the plate. It only helps if the cache survives, so set `PLATE_CACHE_DIR=/data` (the `car-cache` volume).
- Past-date VIN probes (up to 3) also count toward the 6/day limit.
