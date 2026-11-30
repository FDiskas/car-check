---
name: build-bun-version-pinning
description: How the Bun version can (and cannot) be pinned in Dokploy builders — Nixpacks ignores engines.bun, Railpack honours it.
keywords: [nixpacks, railpack, dockerfile, bun-version, engines, packageManager, dokploy, puppeteer, build]
updated: 2026-11-30
---

### Rule / Fact

- **Nixpacks**: you cannot pin the Bun version through `package.json`. `engines` is read only for `node`, and only the major version counts. Bun comes from a nixpkgs archive commit hard-coded in each Nixpacks release (`BUN_NIXPKGS_ARCHIVE` in `src/providers/node/mod.rs`); no `NIXPACKS_BUN_VERSION` exists. Workarounds: a `nixpacks.toml` with `nixpkgsArchive` pointing at a commit that has the wanted bun, or custom `cmds` that install bun manually.
- **Railpack** (also selectable in Dokploy) resolves the Bun version in this order: `RAILPACK_BUN_VERSION` env, then `packageManager: "bun@x.y.z"`, then `engines.bun`, then the default `latest`. Source: `core/providers/node/package_manager.go` and `node.go`.
- When `puppeteer` is listed in dependencies or devDependencies, Railpack automatically adds Chrome runtime apt libraries to the deploy image. `/root/.cache`, where Puppeteer downloads Chrome, is copied into the final image.
- Railpack prunes devDependencies only when `RAILPACK_PRUNE_DEPS` is truthy. It must stay off, because puppeteer is a devDependency that the worker needs at runtime.

### Context & Why

Under Nixpacks, prod got Bun 1.3.0, which core-dumps on `import puppeteer`. The worker exited with code 133 and lookups came back without Regitra technical data. Moving to Railpack with bun pinned to 1.4.4 fixed this (confirmed working 2026-10-24). Do not switch back to Nixpacks.

### Practical Impact

**Since 2026-11-30, prod builds from the `Dockerfile`** (see [[dokploy-railpack-no-cache]]), and Bun is pinned by `FROM oven/bun:1.4.5` (1.4.4 until 2026-11-30). When the bun version changes, update the Dockerfile `FROM` line, both package.json fields, the devcontainer and the local install. The top of the Dockerfile (FROM, WORKDIR, ENV, apt, pinned Chrome), down to "End of shared part", must stay byte-identical with the FDiskas/screenshot Dockerfile, so the host stores the base, the libraries and Chrome (~350 MB) once. Bump the Bun or Chrome version in both repos together. A mismatch costs disk space, not correctness, because `bun x puppeteer browsers install chrome` after `bun install` downloads the Chrome puppeteer actually needs. The Railpack notes below are history.

Earlier fix: package.json pins `bun@1.4.4` through both `packageManager` and `engines.bun`. Dokploy Build Type also has to be switched to Railpack in the UI by the developer; pinning in package.json has no effect under Nixpacks. In short, the approach is: switch Dokploy Build Type to Railpack and pin bun with `packageManager` or `engines.bun` in package.json. Fallback: a Dockerfile.

### Railpack version gotcha

Dokploy defaults to **Railpack 0.15.4**. Its Puppeteer apt list (`gconf-service`, `libappindicator1`, `libgconf-2-4`, `libgdk-pixbuf2.0-0`) no longer exists in the Debian trixie runtime, so the build fails with `apt-get ... exit code 100`. The list was fixed between v0.35.0 and v0.40.1. In Dokploy's Railpack build type, set the Railpack version manually to ≥ 0.40.1; the field is `railpackVersion`.
