---
name: frontend-car-image
description: The UI ignores the server's carImage and re-queries Wikipedia itself with a simpler first-result strategy.
keywords: [frontend, wikipedia, car-image, duplicate, index.tsx]
updated: 2026-10-24
---

### Rule / Fact

`public/index.tsx` has its own `fetchCarImage` (browser-side Wikipedia call, `origin=*`, takes the first search hit). After `/api/plate/:plate` returns, it calls it instead of using `lookup.carImage`, which the server already computes with the ranked `rankCandidates` logic in src/car-image-finder.ts.

### Context & Why

Duplicate logic: the server version is the better (ranked, tested) one; the two can show different images.

### Practical Impact

When touching car-image behavior, change both places or switch the UI to `result.carImage`.
