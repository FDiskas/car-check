# About This Project

**CarApi** is a backend API built with [Elysia](https://elysiajs.com/) running on the [Bun](https://bun.sh/) runtime. It provides endpoints for checking vehicle registration and insurance status in Lithuania by programmatically interacting with public web services (eregitra.lt and cab.lt) using Puppeteer with stealth plugins to bypass bot detection.

Key features:

- Uses Puppeteer with stealth plugins to automate browser interactions and fetch vehicle data
- Integrates with public Lithuanian vehicle registration and insurance APIs
- Exposes a RESTful API using Elysia
- Aggregate lookup endpoint `GET /api/plate/:plateNo` with a 30-day file-based JSON cache (stored in `cache/`, renewed automatically when an expired plate is requested again, and deleted after expiry). The full VIN is never returned: only its first three characters
- Per-visitor rate limiting and an optional Cloudflare Turnstile CAPTCHA against mass scraping
- Disclaimer and privacy policy (GDPR) pages at `/lt/privatumo-politika` and `/en/privacy-policy`
- Shareable plate URLs — opening `http://localhost:3000/HUD898` loads the UI and shows results for that plate
- `/sitemap.xml` lists the home page, the LT/EN answer pages (`/lt/…`, `/en/…`) but not plate pages, which come from visitors' lookups; `/robots.txt` points crawlers to it
- `/llms.txt` summarises the site for AI assistants; `/openapi.json` redirects to the OpenAPI description at `/api/json`
- Includes OpenAPI documentation for easy integration
- Designed for local development and experimentation

Configuration is done with environment variables, all optional. See [.env.example](.env.example) for the full list and defaults; copy it to `.env` to override them (`cp .env.example .env`).

See the source code in the [src/](src/) directory for implementation details.

# CarApi

This project is called **CarApi**. It is built using Elysia and runs on the Bun runtime.

## Getting Started

To get started, clone this repository and install dependencies:

```bash
git clone <repo-url>
cd car-check
bun install
```

## Development

To start the development server run:

```bash
bun run dev
```

Open http://localhost:3000/ with your browser to see the result.

## Fonts

Manrope and JetBrains Mono are served from this site via [Fontsource](https://fontsource.org/) (SIL Open Font License 1.1). Headings use Manrope ExtraBold; no font is loaded from a third-party host.
