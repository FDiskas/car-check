# About This Project

**CarApi** is a backend API built with [Elysia](https://elysiajs.com/) running on the [Bun](https://bun.sh/) runtime. It provides endpoints for checking vehicle registration and insurance status in Lithuania by programmatically interacting with public web services (eregitra.lt and cab.lt) using Puppeteer with stealth plugins to bypass bot detection.

Key features:

- Uses Puppeteer with stealth plugins to automate browser interactions and fetch vehicle data
- Integrates with public Lithuanian vehicle registration and insurance APIs
- Exposes a RESTful API using Elysia
- Includes OpenAPI documentation for easy integration
- Designed for local development and experimentation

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
