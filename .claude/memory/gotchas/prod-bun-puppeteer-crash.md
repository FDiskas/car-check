---
name: prod-bun-puppeteer-crash
description: In prod (Dokploy/Nixpacks image) Bun 1.3.0 crashes with SIGABRT/SIGTRAP when importing puppeteer, so Regitra technical data is missing.
keywords: [prod, bun, puppeteer, crash, exit-133, sigtrap, nixpacks, dokploy, regitra, chromium]
updated: 2026-10-24
---

### Rule / Fact

The prod container `vibe-car-lqcpws` (car.coders.lt) is built by Dokploy using Nixpacks (Ubuntu 24.04, bun at `/nix/var/nix/profiles/default/bin/bun`). Its Bun is **1.3.0**; local dev uses 1.4.4.
- Under Bun 1.3.0, `await import('puppeteer-extra')` (and a plain `puppeteer.launch`) aborts the process with a core dump. The worker then exits with code 133 or 134, and `/api/plate/:plate` returns `{"error":"Automation worker failed","details":"Regitra worker exited with code 133"}`. Insurance and VIN decode still work, so the response looks partial and has no technical data.
- The API server itself is fine because it never imports Puppeteer. Only the worker subprocess does.
- In the image, `/bin/chromium-browser` is only an Ubuntu snap stub that does not work. Puppeteer uses its own download in `~/.cache/puppeteer` (chrome 146). It has not been verified that this Chrome's system libraries are present in the image.

### Context & Why

The repo has no Dockerfile and no pinned Bun version, so Nixpacks picks whatever Bun its nixpkgs channel provides.

### Practical Impact

- Fix: Nixpacks cannot pin bun via package.json. Either switch Dokploy to Railpack and pin bun with `engines.bun`/`packageManager` (see [[build-bun-version-pinning]]), or use a Dockerfile based on `oven/bun:1.4.x` with Debian chromium.
- To check prod quickly: `curl https://car.coders.lt/api/plate/KNS754` and look for `"error":"Automation worker failed"`.
