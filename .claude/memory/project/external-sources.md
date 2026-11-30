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
| api.auto.dev | src/vin-decoder.ts (`decodeWithAutoDev`) | GET `/vin/<VIN>?apiKey=` — needs `AUTO_DEV_API_KEY`; free tier 1000 req/month, 429 → `AutoDevQuotaError`, `VinDecoder` stops calling it until the 1st of next month (UTC, in memory) | decoded vehicle incl. `vehicle.year` |
| NHTSA vPIC | src/nhtsa-vin-decoder.ts | GET `DecodeVinValues/<VIN>?format=json`, free, no key; mapped to the auto.dev shape (`source: "NHTSA vPIC"`). Useful only for North American-market VINs; EU VINs give make + year only | same fields as auto.dev |
| Wikipedia API | src/car-image-finder.ts | search (srlimit 5) → `rankCandidates` scoring (model token ×3, make 2, year 2/1) → pageimages thumbnail 1200px | `carImage {src,pageUrl}` |

### Context & Why

These are public Lithuanian web services with no official API; the integrations are reverse-engineered and fragile (bot detection, nonce, reCAPTCHA). Regitra is the only source needing a real browser.

### Practical Impact

If lookups break, first suspect upstream HTML/JS changes: cab.lt `dropParam` block, eregitra reCAPTCHA site key / endpoint, or the browser UA (Chrome 131 Windows, in src/config.ts).

### VIN without a current policy

- cab.lt `handle_get_insurance` accepts a **past** `accidenttime` (UI datepicker has only `maxDate: today`). It returns the policy valid at that moment, including `vehicleVIN`. Verified 2026-10-24: KNS754 at 2023-10 → older ERGO policy + VIN. Each such query counts toward the 6/plate/day limit ([[cab-lt-rate-limit]]).
- cab.lt `handle_get_vin` (POST `nonce`, `vin`) → `{"status":"1","rsp":{"vin","accidentCount","knownFrom","dataForYears":"5"}}`. Only a **count** of insured LT accidents in a fixed **5-year** window, with no dates, damage or amounts. Empty `knownFrom` means the VIN is unknown. Error `rsp.code` `-5` means a bad VIN, `-6` means the IP used up its 6 checks for the day (any VIN). No plate→VIN.
- eregitra registration-data and ITAIS (itais.vta.lt TA check) both need **two identifiers**: plate + VIN, or plate + registration certificate no. ITAIS also has an image captcha. No public plate-only TA source exists.
- A VIN from an old policy may belong to another car if the plate was reassigned; Regitra rejects a mismatched plate+VIN pair, which acts as the check.

### Other usable cab.lt data

- The `handle_get_insurance` response also carries `main.vehicleBrand/vehicleModel/vehicleType`, `main.contractNo`, `main.greenCardNo` (when `accidentunion` is `NONEEE`), `main.result` (`DR` = insured, `NR` = none), and `data.subject[]`. `subject[0]` (`type: "D"`) is the insurer's contact record: address1/2, phone, email, www. `type: "B"` is CAB itself.
- When `knownFrom` from `handle_get_vin` is later than the start of the 5-year window, it is the date CAB first saw the VIN. That is when the car was first insured in LT, which approximates the import date or first registration.
- Answers about past dates never change, so past-date policy probes can be cached permanently.
- The other AJAX actions (`get_subjects`, `get_info_center`, `get_representative`, `get_insurance_company`) only return directories of insurers, representatives and foreign information centres. They hold no per-vehicle data.
- cab.lt cannot be called from the browser. `admin-ajax.php` sends no `Access-Control-Allow-Origin`, and an OPTIONS preflight returns 403, so JS on our domain cannot read its responses. `X-Frame-Options: SAMEORIGIN` + `frame-ancestors 'self'` also block iframes. The only client-side route is to send the user to cab.lt's own page (`/planuojantiems-isigyti-automobili/`, the VIN form).
