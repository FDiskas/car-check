---
name: dokploy-railpack-no-cache
description: Dokploy Railpack builds have no layer cache — a fresh buildx builder is created and removed per deploy, so redeploys take ~5 min.
keywords: [dokploy, railpack, buildx, cache, slow, deploy-time, dockerfile]
updated: 2026-10-24
---

### Rule / Fact

For every Railpack deploy, Dokploy (`packages/server/src/utils/builders/railpack.ts`):
- reinstalls railpack via `install.sh`;
- creates a new `docker buildx` builder named `railpack-<app>-<nanoid>` with the docker-container driver;
- removes that builder after the build.

The BuildKit cache lives inside the builder container, so it is thrown away every time. Each deploy therefore pulls moby/buildkit and railpack-builder (~240 MB), runs `apt-get install` for ~40 Puppeteer libraries, runs `bun install`, downloads Chrome through puppeteer's postinstall, runs `bun run build`, and exports the image. A redeploy takes about 5 min; under Nixpacks it took about 40 s.

### Context & Why

This is a Dokploy design choice: unique builder names avoid races between concurrent deploys. It cannot be fixed from this repo.

### Practical Impact

For fast redeploys use Build Type "Dockerfile". It builds on the host Docker daemon, so layer cache survives between deploys. Pin bun through the `oven/bun:<ver>` base image and install Chromium via apt with `PUPPETEER_SKIP_DOWNLOAD`. The `build` script (`bun build --compile` → `server` binary) is not used by prod start, so it is wasted build time under Railpack.
