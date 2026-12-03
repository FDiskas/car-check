---
name: deployment-server
description: die.lt hosting server — SSH as root, apps run as Dokploy-managed Docker Swarm services behind Traefik.
keywords:
    [deploy, server, die.lt, ssh, dokploy, docker, swarm, traefik, crowdsec]
updated: 2026-11-30
---

### Rule / Fact

- Host: `die.lt`, connect with `ssh root@die.lt`. Plain `ssh die.lt` from the devcontainer fails because the default user `vscode` does not exist there.
- Auth: the developer's key `id_rsa_die.lt` is forwarded into the devcontainer through the VS Code SSH agent. There is no `~/.ssh/config` in the container.
- Platform: **Dokploy** (v0.30.x, UI on port 3000) manages the apps as Docker Swarm services named `<app>-<6-char-id>`. Its own postgres and redis run alongside.
- Ingress: `dokploy-traefik` is the only service publishing 80/443. **CrowdSec** runs as a security layer.
- This CarApi project is the `vibe-car-lqcpws` service (confirmed by the developer), public at **https://car.coders.lt**. Since 2026-11-30 the image is built from the repo `Dockerfile` (before that: Railpack). It starts as `tini -- bun --smol src/index.ts`. The server hosts many other unrelated `vibe-*` apps, proxied through **Cloudflare** (`server: cloudflare` header). Cloudflare may replace origin 502/504 responses with its own HTML page, and it cuts requests at ~100 s (HTML 524). API errors therefore use 503, and cab.lt calls have a 20 s timeout. Image built by Railpack (Debian trixie), started with `bun run start`. The server hosts many other unrelated `vibe-*` apps.
- Dokploy app settings for car-check: provider GitHub (repo `car-check`, branch `main`, build path `/`), trigger **On Push** (a push to main redeploys). Build type: switch it to **Dockerfile** before pushing the Dockerfile commits. Dokploy only uses a Dockerfile when Build Type is set to "Dockerfile"; adding the file alone changes nothing. Under Railpack without `railpack.json`, tini would be gone (see [[build-bun-version-pinning]], [[dokploy-railpack-no-cache]]).
- Other services on the host: `vibe-preview-rqajq9` is the FDiskas/screenshot repo (Dockerfile build, puppeteer). Its Dockerfile head is shared byte-for-byte with car-check's.
- Disk: 50 GB, and it fills up. On 2026-11-30 deploys failed with "no space left on device" until a leftover railpack builder volume (7 GB) and unused images (12 GB) were removed. Check with `docker system df` and `docker system df -v`, and never prune volumes.

### Context & Why

The developer hosts their side projects on this one box through Dokploy, so deploys go through Dokploy, not manual `docker run`.

### Practical Impact

- Use `root@` for every SSH command.
- Do not restart or remove other `vibe-*`, `dokploy-*`, traefik or crowdsec containers.
- CrowdSec/firewall blocks SSH after a burst of connections: about 5 quick `ssh` calls in a few minutes got the dev IP's port 22 timing out while HTTPS kept working. Batch everything into as few SSH sessions as possible, and do not guess usernames.

- Volume (seen in Dokploy UI 2026-11-30): type VOLUME, name `car-cache`, mount path `/data`. The app writes its cache to `PLATE_CACHE_DIR` (default `cache` relative to `/app`, i.e. `/app/cache`), so the volume only persists data when Dokploy env has `PLATE_CACHE_DIR=/data`. **This was confirmed set on 2026-11-30** (`printenv` in the container, with `*.json` files present in /data). To delete one plate's cache: `docker run --rm -v car-cache:/c alpine rm -v /c/<PLATE>.json`. Without it every redeploy wiped the plate/VIN cache (seen as `/HUD898` → 404 while `/KHH214` → 200).
