---
name: regitra-worker
description: Regitra scraping runs in a spawned Bun subprocess per request, limited by a semaphore; worker path is cwd-relative.
keywords: [regitra, puppeteer, subprocess, worker, semaphore, build, compile, chromium]
updated: 2026-10-24
---

### Rule / Fact

`fetchVehicle` spawns `process.execPath src/regitra-worker.ts <base64 JSON payload>` for every call, reads JSON from stdout, error text from stderr. A `Semaphore(MAX_BROWSER_CONCURRENCY)` limits parallel browsers; the worker is killed after `REGITRA_WORKER_TIMEOUT_MS`.

### Context & Why

Isolating Puppeteer in a subprocess guarantees Chromium and its memory are fully released after each lookup and a hung browser cannot take down the server.

### Practical Impact

- The worker path `src/regitra-worker.ts` is relative to the **current working directory** — the server must be started from the repo root, and the `bun build --compile` binary still needs the `src/` sources and `node_modules` (puppeteer) on disk next to it.
- Worker stdout must contain only the JSON result — never `console.log` in regitra-worker.ts.
- Chromium must exist (devcontainer installs `/usr/bin/chromium`; otherwise `bun run prepare`).
