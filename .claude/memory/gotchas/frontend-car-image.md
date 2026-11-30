---
name: frontend-car-image
description: Car photo comes only from the server (src/car-image-finder.ts); Wikimedia needs a User-Agent; generation is picked by infobox production years.
keywords: [frontend, wikipedia, car-image, generation, user-agent, 429, og-image]
updated: 2026-11-30
---

### Rule / Fact

- The UI uses `lookup.carImage` from `/api/plate/:plate`; its own browser-side Wikipedia search was removed (2026-11-30). Change image behaviour only in src/car-image-finder.ts.
- Wikimedia answers HTTP 429 to requests without an identifying `User-Agent`, so `WIKI_HEADERS` must stay on every Wikipedia fetch.
- Generation choice: search → `rankCandidates` → for up to 5 titles that name the make and a model token, read the infobox `production` field (first entry only, before `<br>`/`|`) → `pickGeneration` puts the narrowest range covering the year first.
- Year for the search, in order: auto.dev `vinDecode.vehicle.year` → Regitra `yearProduced` → `firstRegDate` → VIN 10th char (`modelYearFromVin`, latest 30-year cycle ≤ next year). Model: `vinDecode.vehicle.model` ("5 Series") before Regitra trim ("528i xDrive").

### Context & Why

KHH214 (2002 Subaru Legacy, no vinDecode) showed the 2020 Legacy from the main article: no year reached the search and the main article scored the same as the generation page. Later `production` entries (e.g. "2011–2016 (cabriolet)") picked Golf Mk6 for a 2015 Golf.

### Practical Impact

- Models whose generations are sections, not separate articles (Audi A4, Toyota Corolla, Opel Astra), still get the main article's photo.
- European VINs may not encode the model year; the VIN year is only the last fallback.
- Cached results keep the old photo (and og:image) until the 24h result cache refreshes on the next lookup.
