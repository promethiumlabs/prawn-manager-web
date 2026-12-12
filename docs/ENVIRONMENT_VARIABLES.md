# Web Environment Variables

## Variable Inventory

| Variable       | Purpose                                                                | Required                                                                           | Example Format                      | Exposed to Browser?                      | Build / Runtime |
| -------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------- | ---------------------------------------- | --------------- |
| `VITE_API_URL` | Base URL for the standalone Prawn Manager REST API (`/api/v1`)         | **Required in Staging/Prod** (falls back to `http://localhost:4000/api/v1` in dev) | `https://api.yourdomain.com/api/v1` | **Yes** (`import.meta.env.VITE_API_URL`) | **Build time**  |
| `NITRO_PRESET` | Optional Nitro output preset override when building for a Node.js host | Optional (defaults to `cloudflare-module`)                                         | `node-server`                       | No                                       | **Build time**  |

## Environment Examples

- **Development (`.env`):**
  ```env
  VITE_API_URL=http://localhost:4000/api/v1
  ```
- **Staging (CI/CD build env):**
  ```env
  VITE_API_URL=https://staging-api.yourdomain.com/api/v1
  ```
- **Production (CI/CD build env):**
  ```env
  VITE_API_URL=https://api.yourdomain.com/api/v1
  ```

## Security Notice

All `VITE_*` variables are bundled directly into public client JavaScript downloaded by every user's browser. **Never** add database URLs, JWT secrets, API keys, or private credentials with a `VITE_` prefix.
