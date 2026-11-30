---
name: frontend-car-image
description: Car photo comes only from the server (src/car-image-finder.ts); Wikimedia needs a User-Agent; generation is picked by overlap of infobox production months with the car's build period (model years start mid-previous-year).
keywords: [frontend, wikipedia, car-image, generation, user-agent, 429, og-image, model-year, e60, f10]
updated: 2026-11-30
---

### Rule / Fact

- The UI uses `lookup.carImage` from `/api/plate/:plate`; its own browser-side Wikipedia search was removed (2026-11-30). Change image behaviour only in src/car-image-finder.ts.
- Wikimedia answers HTTP 429 to requests without an identifying `User-Agent`, so `WIKI_HEADERS` must stay on every Wikipedia fetch.
- Generation choice: search → `rankCandidates` → for up to 5 titles that name the make and a model token, read the infobox `production` field (first entry only, before `<br>`/`|`) → `parseProductionYears` reads months too ("September 2009–2016" → from 2009.67; a year without a month = whole year; ranges are decimal years, end exclusive) → `pickGeneration` puts first the generation with the largest overlap with `buildPeriod(year)`, ties → narrowest range.
- Year for the search is a `CarYear {year, kind}`, in order: VIN decode `vinDecode.vehicle.year` (model) → Regitra `yearProduced` (production) → `firstRegDate` (production) → VIN 10th char `modelYearFromVin` (model). `buildPeriod`: production year Y = [Y, Y+1), model year Y = [Y-0.5, Y+0.5) because MY Y goes on sale mid Y-1. Model: `vinDecode.vehicle.model` ("5 Series") before Regitra trim ("528i xDrive").

### Context & Why

KHH214 (2002 Subaru Legacy, no vinDecode) showed the 2020 Legacy from the main article: no year reached the search and the main article scored the same as the generation page. Later `production` entries (e.g. "2011–2016 (cabriolet)") picked Golf Mk6 for a 2015 Golf.

KNS754 (US-market MY2010 BMW 528i xDrive, VIN WBANV1C59AC158256, an E60) showed the F10: both infoboxes cover 2010 (E60 "July 2003 – 2010", F10 "September 2009–2016"), equal 7-year spans, and F10 ranked first. NHTSA gives no chassis code (only Series "5-Series", Model "528i"). Fixed 2026-11-30 with month-precision ranges plus the model-year build window: MY2010 → E60, MY2011 → F10.

### Practical Impact

- Models whose generations are sections, not separate articles (Audi A4, Toyota Corolla, Opel Astra), still get the main article's photo.
- European VINs may not encode the model year; the VIN year is only the last fallback.
- Cached results keep the old photo (and og:image) until the 30-day result cache refreshes on the next lookup.
