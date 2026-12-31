# Prawn Manager Web

Standalone React + TypeScript + TanStack Start/Router web dashboard for `SUPER_ADMIN` and `MASTER` administrators.

> **Synchronization Note:** Shared types, API error models, URL builders, and pure domain calculations live in [`src/shared/`](./src/shared/). Keep shared contracts aligned with `prawn-manager-api` and `prawn-manager-mobile`.

## Runtime Requirements

- **Node.js:** `>= 20.0.0` (verified with Node v24.18.0)
- **npm:** `>= 10.0.0`

## Quick Start (Local Development)

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment:**
   ```bash
   cp .env.example .env
   ```
   Set `VITE_API_URL` to your running API URL (e.g., `http://localhost:4000/api/v1`).
3. **Start the development server:**
   ```bash
   npm run dev
   ```

## Scripts Reference

| Command | Script | Description |
|---|---|---|
| Clean install | `npm ci` | Install exact dependencies from `package-lock.json` |
| Development | `npm run dev` | Start Vite dev server (`vite dev`) |
| Type check | `npm run typecheck` | Run strict TypeScript check (`tsc --noEmit`) |
| Lint | `npm run lint` | Run ESLint + Prettier check (`eslint .`) |
| Format | `npm run format` | Auto-format workspace files (`prettier --write .`) |
| Test | `npm test` | Run Vitest unit & routing tests (`vitest run`) |
| Production build | `npm run build` | Build client and Nitro SSR output (`vite build` -> `.output/`) |
| Preview | `npm run preview` | Preview built output locally (`vite preview`) |

## Architecture & Build Output

- Built with `@lovable.dev/vite-tanstack-config`, **TanStack Start**, and **Nitro (`3.0.260603-beta`)**.
- `npm run build` is **not** a plain static Vite `dist/` bundle — it produces an SSR + static asset directory at `.output/`:
  - `.output/public/` — Static client assets (JS/CSS/images/manifest)
  - `.output/server/index.mjs` — Nitro SSR server entry
  - `.output/nitro.json` — Deployment preset metadata:
    - Default: `cloudflare-module` (emits `.output/server/wrangler.json` for Cloudflare Workers)
    - Node server (`NITRO_PRESET=node-server npm run build`): emits `node-server` preset runnable via `node .output/server/index.mjs`

## Documentation

- [Expenditure Tracker](./docs/EXPENDITURE.md)

- [Deployment Guide](./docs/DEPLOYMENT.md)
- [Environment Variables](./docs/ENVIRONMENT_VARIABLES.md)
