---
name: tech-stack
description: Runtime, frameworks, tooling, scripts and code style used in CarApi.
keywords: [bun, elysia, react, tailwind, puppeteer, testing, prettier, devcontainer]
updated: 2026-10-24
---

### Rule / Fact

- Runtime / package manager: **Bun** (bun.lock, bunfig.toml; `.nvmrc` = 22 is only for Puppeteer/Node tooling). Tests: `bun test src/` (bun:test, files `*.test.ts` next to source).
- Backend: Elysia 1.4 + `@elysiajs/openapi` (`fromTypes()`) + `@elysiajs/static`. Validation with Elysia `t` schemas.
- Frontend: React 19, Tailwind CSS v4 via `bun-plugin-tailwind` (configured in bunfig.toml `[serve.static]`), lucide-react icons. Fonts (Manrope, JetBrains Mono) self-hosted via @fontsource.
- Scraping: puppeteer + puppeteer-extra + stealth plugin (devDependencies, but needed at runtime by the worker).
- Scripts: `dev` (watch), `start` (`bun --smol`), `build` (`bun build --compile` → single `server` binary, git-ignored), `prepare` (installs Puppeteer Chrome).
- Port is hard-coded 3000.
- Code style (.prettierrc): tabs, no semicolons, single quotes, no trailing commas. Backend files use tabs; `public/index.tsx` currently uses 4-space indentation.
- tsconfig path aliases `@server`, `@server/*`, `@public/*` exist but code uses relative imports.
- Declared but unused deps: `@elysiajs/eden`, `@tanstack/react-query`, `clsx`.

### Context & Why

Devcontainer (Debian + bun feature) installs system `chromium` and sets `PUPPETEER_SKIP_DOWNLOAD=true`, `PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium` instead of the Puppeteer-bundled Chrome.

### Practical Impact

Use `bun` commands, not npm/node. Match prettier style in backend code.
