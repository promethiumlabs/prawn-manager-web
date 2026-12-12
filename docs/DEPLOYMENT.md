# Web Deployment Guide

## 1. Runtime & Build Verification

- **Node.js (build & Node-SSR host):** `>= 20.0.0`
- **Clean install:** `npm ci`
- **Type check:** `npm run typecheck` (`tsc --noEmit`)
- **Lint:** `npm run lint` (`eslint .`)
- **Tests:** `npm test` (`vitest run`)
- **Production build:** `npm run build` (`vite build`)
- **Build output directory:** `.output/` (`.output/public/` + `.output/server/`)

## 2. Hosting Model (Nitro SSR + Static Assets)

`vite.config.ts` uses `@lovable.dev/vite-tanstack-config` with TanStack Start (`src/server.ts`) and Nitro (`3.0.260603-beta`). `npm run build` produces a Nitro SSR server + static assets in `.output/` rather than a purely static `dist/` SPA.

### Option A: Standard Node.js Server / Container / PaaS
1. Build with `NITRO_PRESET=node-server` and the production `VITE_API_URL`:
   ```bash
   # Linux / macOS
   VITE_API_URL="https://api.yourdomain.com/api/v1" NITRO_PRESET=node-server npm run build

   # Windows PowerShell
   $env:VITE_API_URL="https://api.yourdomain.com/api/v1"; $env:NITRO_PRESET="node-server"; npm run build
   ```
   Verified `.output/nitro.json` emits `"preset": "node-server"`, `"serverEntry": "server/index.mjs"`, and `"publicDir": "public"`.
2. Start the production Node.js SSR server:
   ```bash
   node .output/server/index.mjs
   ```
3. Place behind an HTTPS/TLS reverse proxy (Nginx, Caddy, ALB, Cloudflare, etc.).

### Option B: Cloudflare Workers / Edge (Default Nitro Preset)
1. Build with production `VITE_API_URL` (no `NITRO_PRESET` override needed):
   ```bash
   VITE_API_URL="https://api.yourdomain.com/api/v1" npm run build
   ```
   Verified `.output/nitro.json` emits `"preset": "cloudflare-module"` and generates `.output/server/wrangler.json`.
2. Deploy via Nitro/Wrangler:
   ```bash
   npx nitro deploy --prebuilt
   ```

## 3. API Connectivity & CORS Requirements

- `VITE_API_URL` is embedded into browser JavaScript at **build time** (`src/services/api-client.ts`).
- Changing the API URL requires **rebuilding** the Web bundle (`npm run build`).
- Ensure the exact Web origin (e.g., `https://admin.yourdomain.com`) is listed in the API's `CORS_ORIGIN` environment variable.
- Serve Web over **HTTPS** in Staging and Production.
