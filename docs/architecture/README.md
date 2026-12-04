# PennyWings architecture

| Directory | Responsibility |
| --- | --- |
| `src/app` | Bootstrap providers, route definitions and prefetch, auth guards, persistent signed-in layout |
| `src/pages` | Route entry points, URL state and feature composition |
| `src/features` | Auth, accounts, transactions, categories, debts, budgets, goals, shared accounts, dashboard, reports, assistant and profile |
| `src/workflows` | Shared transaction recording, account management, monitoring and cross-domain cache invalidation |
| `src/shared` | Supabase and TanStack Query clients, generated DB types, reusable UI, hooks, config and assets |
| `src/pwa`, `src/styles` | PWA registration and worker source, global and mobile styles |
| `supabase` | Ordered database migrations, pgTAP coverage and Edge Functions with shared runtime helpers |
| `tests` | Browser, integration and unit suites, plus reusable mock data and setup |

The app composes pages and workflows. Pages use feature hooks or workflows for data access. Workflows coordinate features. Shared code serves all layers. A feature may use another feature's public `index.ts`, `api/index.ts` or `model/index.ts` for a one-way dependency. ESLint checks static imports across these boundaries.

## Recording a transaction

Activity and mobile quick-add both use the [record transaction workflow](../../src/workflows/record-transaction/useTransactionComposer.ts). It loads usable account and category options and connects the form to the transaction mutation hooks. The feature maps form values, reads the source balance for early feedback and calls the checked PostgreSQL RPC. PostgreSQL applies the authoritative balance and ledger changes atomically. On success, the workflow invalidates the affected accounts, Activity, dashboard, reports and monitoring caches. Activity separately loads its paginated list through the transaction feature.

## Monitoring

The Monitoring route owns the selected tab, dialogs and rendering. The [monitoring workflow](../../src/workflows/monitoring/useMonitoringData.ts) loads budgets, goals, expense categories and account options, calculates the combined summary and refreshes affected caches after writes. The budgets API calculates period spending, and the goals API resolves manual progress or linked account balances. The workflow caches the combined result by user and tab.

## Verification

Run `npm run lint`, `npm run build`, `npm test`, and `npm run test:e2e`. The browser suites use local mock data and exercise the same routes and write entry points as the app. After building, run `npx playwright test --config=playwright.pwa.config.ts` for the production worker.
