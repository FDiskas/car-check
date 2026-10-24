---
name: frontend-i18n
description: SPA is bilingual (EN/LT) via the developer's own vertimai tool format; how translations are stored, switched and pluralized.
keywords: [i18n, translations, lithuanian, language, vertimai, frontend, plural]
updated: 2026-10-24
---

### Rule / Fact

- UI strings live in `public/i18n/translations.json`, a flat `{ key: { en, lt } }` file edited with the developer's own tool https://fdiskas.github.io/vertimai/ (repo FDiskas/vertimai). Keys are flat camelCase: the helper only types top-level keys, so don't use dotted or nested keys.
- `public/i18n/translate.ts` is the tool's helper template, copied verbatim. Keep it unchanged so it can be re-synced from upstream.
- `public/i18n/language.ts` stores the current language: saved `localStorage.language`, else browser `lt*`, else `en`. It also sets `<html lang>` and supplies the date locale for `formatDate`.
- `translate` is mutated in place, so React doesn't notice a switch. The App keeps a `language` state, and changing it re-renders the tree. Components must read `translate.x` at render time, never cache it at module level.
- Plurals in the template are only `count === 1 ? one : other`. That is wrong for Lithuanian 21, 31, … and 10–20, so LT `other` uses neutral wording ("Draudiminių eismo įvykių: {count}"). Plural functions return the raw template, so wrap them in `withParams(..., { count })`.
- Server-side error messages (`insurance.error`, API `error`) are still English only.

### Practical Impact

New UI text means adding a key to translations.json with both `en` and `lt`. Flags are inline SVGs, because emoji flags don't render on Windows. `tsconfig` has `resolveJsonModule: true` for the JSON import types.
