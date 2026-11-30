# Bun 1.3.0 core-dumps on `import puppeteer`. Keep in sync with package.json
# (packageManager and engines.bun).
FROM oven/bun:1.4.4

WORKDIR /app
ENV NODE_ENV=production \
    PUPPETEER_CACHE_DIR=/app/.cache/puppeteer

# Chrome's runtime libraries, plus tini (see ENTRYPOINT)
RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates fonts-liberation tini \
      libasound2 libatk-bridge2.0-0 libatk1.0-0 libatomic1 libcairo2 libcups2 \
      libdbus-1-3 libdrm2 libexpat1 libfontconfig1 libgbm1 libgdk-pixbuf-2.0-0 \
      libglib2.0-0 libgtk-3-0 libnspr4 libnss3 libpango-1.0-0 libpangocairo-1.0-0 \
      libx11-6 libx11-xcb1 libxcb1 libxcomposite1 libxcursor1 libxdamage1 \
      libxext6 libxfixes3 libxi6 libxkbcommon0 libxrandr2 libxrender1 libxss1 \
      libxtst6 \
  && rm -rf /var/lib/apt/lists/*

# puppeteer is a devDependency the Regitra worker needs at runtime, so install
# everything. Chrome is installed explicitly rather than through `prepare`, so
# this layer and the Chrome layer stay cached until bun.lock changes.
COPY package.json bun.lock bunfig.toml ./
RUN bun install --frozen-lockfile --ignore-scripts
RUN bun x puppeteer browsers install chrome

COPY . .

# Runs as root: the car-cache volume (/app/cache) already holds files written
# by root under the previous Railpack image.
EXPOSE 3000

# Chrome's helpers (crashpad, zygote, renderers) outlive browser.close() and are
# re-parented to PID 1. bun never reaps them, and as PID 1 it piled up hundreds
# of zombies until Chrome could no longer spawn (EAGAIN). tini reaps them.
ENTRYPOINT ["tini", "--"]
CMD ["bun", "--smol", "src/index.ts"]
