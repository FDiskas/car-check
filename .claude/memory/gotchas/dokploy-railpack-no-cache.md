---
name: dokploy-railpack-no-cache
description: Dokploy Railpack builds have no layer cache — a fresh buildx builder is created and removed per deploy, so redeploys take ~5 min.
keywords: [dokploy, railpack, buildx, cache, slow, deploy-time, dockerfile]
updated: 2026-11-30
---

> **2026-11-30: moved off Railpack.** car-check now builds from the repo `Dockerfile`. `railpack.json` was removed. Dokploy Build Type has to be set to "Dockerfile" in the UI. The notes below explain why the move was made.

### Rule / Fact

For every Railpack deploy, Dokploy (`packages/server/src/utils/builders/railpack.ts`):
- reinstalls railpack via `install.sh`;
- creates a new `docker buildx` builder named `railpack-<app>-<nanoid>` with the docker-container driver;
- removes that builder after the build.

The BuildKit cache lives inside the builder container, so it is thrown away every time. Each deploy therefore pulls moby/buildkit and railpack-builder (~240 MB), runs `apt-get install` for ~40 Puppeteer libraries, runs `bun install`, downloads Chrome through puppeteer's postinstall, runs `bun run build`, and exports the image. A redeploy takes about 5 min; under Nixpacks it took about 40 s.

### Context & Why

This is a Dokploy design choice: unique builder names avoid races between concurrent deploys. It cannot be fixed from this repo.

### Practical Impact

For fast redeploys use Build Type "Dockerfile". It builds on the host Docker daemon, so layer cache survives between deploys. The `build` script (`bun build --compile` → `server` binary) is not used by prod start, so it is wasted build time under Railpack.

Disk incidents on 2026-11-30 also came from Railpack:
- An interrupted build left its builder container running. Its `buildx_buildkit_railpack-…_state` volume held 7 GB. Because the container was "running", `docker builder prune`, `image prune` and Dokploy's Daily Docker Cleanup all left it alone. `docker buildx ls` did not list it either. It had to be removed by hand with `docker rm -f` and `docker volume rm`.
- The docker-container driver exports the image as a tarball and then loads it into the daemon, so during a build the image sits on disk twice. The first failed deploy ran out of space at that step.

The Dockerfile keeps Chrome from `puppeteer browsers install chrome`, which is the version prod already ran, rather than apt chromium, whose CDP version could drift from puppeteer's.
