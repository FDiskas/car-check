---
name: regitra-worker
description: Regitra scraping runs in a spawned Bun subprocess per request, limited by a semaphore; worker path is cwd-relative.
keywords: [regitra, puppeteer, subprocess, worker, semaphore, build, compile, chromium]
updated: 2026-11-30
---

### Rule / Fact

`fetchVehicle` spawns `process.execPath src/regitra-worker.ts <base64 JSON payload>` for every call, reads JSON from stdout, error text from stderr. A `Semaphore(MAX_BROWSER_CONCURRENCY)` limits parallel browsers; the worker is killed after `REGITRA_WORKER_TIMEOUT_MS`.

### Context & Why

Isolating Puppeteer in a subprocess guarantees Chromium and its memory are fully released after each lookup and a hung browser cannot take down the server.

### Practical Impact

- The worker path `src/regitra-worker.ts` is relative to the **current working directory** — the server must be started from the repo root, and the `bun build --compile` binary still needs the `src/` sources and `node_modules` (puppeteer) on disk next to it.
- Worker stdout must contain only the JSON result — never `console.log` in regitra-worker.ts.
- Chromium must exist (devcontainer installs `/usr/bin/chromium`; otherwise `bun run prepare`).
- **Signals (fixed 2026-11-29):** puppeteer's default `handleSIGTERM` closes Chrome but never calls `process.exit`, so a Bun worker hit by SIGTERM kept running forever (≈90 % CPU, ~66 MB each). The client then waited on `worker.exited` forever and the semaphore slot leaked. This was reproduced locally. Now the worker launches with `handleSIG*: false` and its own handlers kill Chrome's process group with `process.kill(-pid)`, because Chrome is spawned detached and leads its own group. The worker then exits. The client sends SIGTERM, then SIGKILL after 5 s. Never use a bare SIGKILL on the worker: it orphans the detached Chrome.
- **Prod EAGAIN (2026-11-29):** prod lookups failed with `posix_spawn .../chrome_crashpad_handler: Resource temporarily unavailable (11)`. The container could no longer spawn processes, so `technicalInspectionValid` was missing and the UI showed "Expired". Cause: orphaned Chrome processes become zombies because PID 1 (bun) never reaps them, and they exhaust the pids limit. Verified on the host on 2026-11-30. car-check now runs `tini` as PID 1, and its container has no zombies. The 711 zombies found on the host came from another Dokploy service, `vibe-preview` (repo FDiskas/screenshot, deployed from a Dockerfile). It ran `bun start` as PID 1, without tini. It was fixed on 2026-11-30 with `ENTRYPOINT ["tini", "-g", "--"]`. So when the host has zombies, check which container their parent bun belongs to (`/proc/<ppid>/cgroup`) before blaming car-check. Fix: the `Dockerfile` installs `tini` and runs `ENTRYPOINT ["tini", "--"]` before `bun --smol src/index.ts`. Removing that ENTRYPOINT brings the zombies back. Before 2026-11-30 this lived in `railpack.json`. There, `deploy.aptPackages` had to start with `"..."`, or it replaced the Puppeteer libs and Chrome failed with a missing `libglib-2.0.so.0`. The UI now shows "Could not check" when Regitra data is missing.
