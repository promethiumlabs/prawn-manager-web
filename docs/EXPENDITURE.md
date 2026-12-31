# Expenditure Tracker Web

MASTER users can open **Expenditure Tracker** from the workspace sidebar. The page uses the authenticated client tenant. SUPER_ADMIN manages clients through Master Accounts. FARM_USER sessions have no expenditure access.

- Add, view, edit, duplicate and delete expenses. Duplicate prepares a draft dated today. Save & Add Another clears the form and keeps it open.
- Select one of the five protected defaults or search and create a custom category in the form. Expense names and payees are free text with suggestions from the authenticated client. Selecting a previous name can offer a category without replacing the current selection or amount.
- Manage Categories lists usage counts and labels protected categories with a lock and **System Default**. Custom categories support create, rename, deactivate and reactivate.
- The main filters apply to the history, selected totals, charts and exports. Today, Yesterday, This Week and This Month show workspace-wide totals for their displayed calendar periods. History uses server pagination and sorting.
- Export CSV downloads every matching record. Print report opens a printable view with the tenant, dates, total, category summary and transactions.

The feature uses the API's `Expense` and `ExpenseCategory` models and authenticated `/api/v1/expenditure` routes. Apply migration `0004_protect_expenditure_defaults` and deploy the API before the updated Web application.

An authentication transition clears the workspace state, operational selection and query cache. Late responses from the earlier session are discarded. Operational query keys also include the actor and tenant.

## Run locally

Set `VITE_API_URL` in the existing Web `.env` to the API URL with its `/api/v1` suffix. From the Web repository:

```sh
npm ci
npm run dev
```

## Build and deploy

Set the production `VITE_API_URL` in the build environment and allow the Web origin in the API `CORS_ORIGIN`. Then follow the existing [Nitro deployment guide](./DEPLOYMENT.md). No additional dependencies or environment variables were introduced.

```sh
npm ci
npm run typecheck
npm run lint
npm test
npm run build
```

For Node SSR, set `NITRO_PRESET=node-server` before building and start the result with `node .output/server/index.mjs`. For the default Cloudflare preset, deploy the built artifact using `npx nitro deploy --prebuilt` through the existing release process.
