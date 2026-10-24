---
name: cab-lt-rate-limit
description: cab.lt allows at most 6 insurance queries per car per day from one host IP; when exceeded, lookups lose the VIN and Regitra returns 400.
keywords: [cab.lt, rate-limit, insurance, vin, regitra, 400, cache, prod, volume]
updated: 2026-10-24
---

### Rule / Fact

- cab.lt `handle_get_insurance` limits one source IP to **6 queries per plate per day**. Over the limit it answers HTTP 200 with `{"data":{"main":{"code":"3","error":"the same host is quering for the same car more than 6 times a day"}}}`.
- `insurance-client.ts` surfaces `data.main.error` as the thrown message. `PlateLookup` puts it into `insurance.error`, and the UI warning toast shows it.
- Without insurance there is no VIN. Regitra `registration-data` called with `vin: ""` returns **HTTP 400**, so `PlateLookup` skips Regitra when the VIN is empty. It returns `error: "Vehicle registration lookup skipped: VIN unknown"`, with the insurance error as `details`.
- Results that contain `error` are not cached, so every retry burns another cab.lt query.
- In prod, `cache/` lives inside the container filesystem and is wiped on every redeploy unless a Dokploy volume is mounted at `/app/cache`.

### Context & Why

On 2026-10-24, repeated KNS754 test lookups from the die.lt server IP during deploy debugging exhausted the daily quota. Prod showed no data while local dev, on a different IP, kept working.

### Practical Impact

- If prod shows `insurance.error` containing "more than 6 times a day", this limit is the cause. It resets daily.
- Avoid repeated test lookups of the same plate from prod.
- Remaining mitigation: mount a persistent Dokploy volume at `/app/cache`.
