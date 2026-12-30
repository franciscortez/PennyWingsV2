# PennyWings architecture

| Directory | Responsibility |
| --- | --- |
| `src/app` | Bootstrap providers, route definitions and prefetch, auth guards, persistent signed-in layout |
| `src/pages` | Route entry points, URL state and feature composition |
| `src/features` | Auth, accounts, transactions, categories, debts, recurring payments, notifications, budgets, goals, shared accounts, dashboard, reports, assistant and profile |
| `src/workflows` | Shared transaction recording, account management, recurring payments, notifications, monitoring and cross-domain cache invalidation |
| `src/shared` | Supabase and TanStack Query clients, generated DB types, reusable UI, hooks, config and assets |
| `src/pwa`, `src/styles` | PWA registration and worker source, global and mobile styles |
| `supabase` | Ordered database migrations, pgTAP coverage and Edge Functions with shared runtime helpers |
| `tests` | Browser, integration and unit suites, plus reusable mock data and setup |

The app composes pages and workflows. Pages use feature hooks or workflows for data access. Workflows coordinate features. Shared code serves all layers. A feature may use another feature's public `index.ts`, `api/index.ts` or `model/index.ts` for a one-way dependency. ESLint checks static imports across these boundaries.

## Recording a transaction

Activity and mobile quick-add both use the [record transaction workflow](../../src/workflows/record-transaction/useTransactionComposer.ts). It loads usable account and category options and connects the form to the transaction mutation hooks. The feature maps form values, reads the source balance for early feedback and calls the checked PostgreSQL RPC. PostgreSQL applies the authoritative balance and ledger changes atomically. On success, the workflow invalidates the affected accounts, Activity, dashboard, reports and monitoring caches. Activity separately loads its paginated list through the transaction feature.

### Checked transaction RPCs

| Call | Result and fee handling |
| --- | --- |
| `record_transaction_checked` | Returns the UUID from `INSERT ... RETURNING id`. Accepts the same named arguments as the fee-aware create call. The fee defaults to zero. |
| `process_transaction_checked` | Returns void. The 10-argument call posts with zero fee. Quick Add and Activity pass `p_fee_amount` as the 11th argument. |
| `update_transaction_checked` | Returns void. The 12-argument call sets the fee explicitly and coalesces `null` to zero. The 11-argument call and `update_transaction` keep the previous fee when the type stays the same and otherwise use zero. |
| `delete_transaction` | Reverses the posted amounts once. Linked repayments must be reversed through Debts. |

The source owner and a transactor on a shared card or eligible e-wallet can post to the owner's ledger. `created_by` records the caller from `auth.uid()`. Viewers cannot post. Only the ledger owner can edit or delete. A transfer requires two distinct, active accounts with the same owner and permission on each. Categories must match the transaction type and be global, the caller's or the owner's. Owners can retain the original category on a member's entry.

PostgreSQL locks accounts in a consistent order and applies the net change per account. Spending debits the principal plus any fee. Transfers and withdrawals credit only the principal, with withdrawals using the owner's cash wallet when available. Income credits the principal and cannot carry a fee. New amounts and fees must be finite and use at most two decimal places. The app supplies fees only for transfers and withdrawals.

A withdrawal keeps `to_wallet_id` null so cash wallet membership cannot expose the source transaction. A private link records the owner's first active cash wallet by creation time and ID, or null if none existed. Edits apply only the principal difference to that wallet. Increases to a linked wallet require an active cash wallet. Decreases, deletion and conversion can reverse credited cash even after archival, soft deletion or reclassification, provided the balance covers the debit. A null link never redirects to a later wallet. Older withdrawals without a link use only the owner's first active cash wallet for principal changes and reversals. The migration leaves existing transactions untouched.

Use the returned UUID inside the same database transaction as any dependent write. Identical expenses produce distinct IDs. The caller owns retry protection. Browser clients can read permitted ledger entries, set opening account balances and edit account metadata. Subsequent balance and ledger changes go through checked RPCs. Legacy direct helpers (`process_transaction`, `update_transaction_legacy`, `update_card_balance` and `update_wallet_balance`) are revoked from browser roles, with `process_transaction` routed through `record_transaction_checked` for privileged compatibility callers. `delete_user_data_checked` remains available to authenticated callers for full account-data removal.

## Monitoring

The Monitoring route owns the selected tab, dialogs and rendering. The [monitoring workflow](../../src/workflows/monitoring/useMonitoringData.ts) loads budgets, goals, expense categories and account options, calculates the combined summary and refreshes affected caches after writes. The budgets API calculates period spending, and the goals API resolves manual progress or linked account balances. The workflow caches the combined result by user and tab.

## Payments

`/payments` opens the combined overview. The Debts and Recurring views use `?view=debts` and `?view=recurring`. Older `/debts` and `/recurring` links redirect to the matching view with their filters, payment IDs and return destination intact.

The overview shares the debt and schedule queries used by notifications. It shows one next unpaid date per schedule, including schedules with reminders off. An active or paused installment plan suppresses the separate debt row. The outstanding debt figure still includes that liability. The 45-day recurring total includes every remaining installment and expense in the window, so adding it to outstanding debt would count some amounts twice.

### Recurring payments

A schedule plans an expense or the repayment of one debt. It never moves money by itself. PostgreSQL stores the plan in `recurring_schedules`, each version of its terms in `recurring_schedule_terms` and each due date in `recurring_occurrences`. Opening or returning to the app calls `sync_recurring_occurrences_checked`, which fills every due date up to 45 days ahead. Dates follow Asia/Manila and are always calculated from the anchor date, so a schedule on the 31st returns to the 31st after a shorter month.

| Call | Effect |
| --- | --- |
| `create_recurring_schedule_checked` | Saves a plan under a client-generated ID. A repeat of the same request returns the same plan. A debt can have one active or paused plan. |
| `update_recurring_occurrence_checked`, `update_recurring_schedule_checked` | Change one payment, or one payment and those after it. Paid, skipped and individually changed payments keep their values. |
| `skip_`, `pause_`, `resume_`, `cancel_recurring_*_checked` | Change what is due. Each takes the plan `version` the person reviewed and rejects a stale one. |
| `record_recurring_expense_checked`, `record_recurring_repayment_checked` | Post one expense or debt repayment through the existing checked RPCs and settle the due date in the same database transaction. The request ID makes a retry return the first result. |
| `list_recurring_candidates_checked`, `link_recurring_payment_checked`, `unlink_recurring_payment_checked` | Match a payment that is already recorded. Linking never changes a balance. |

`recurring_payments` keeps the link between a due date and its ledger entry, including the original amount and date. Triggers reopen the due date when the expense is deleted or the repayment is reversed, and follow edits to the expense. Functions lock rows in one order: ledger entry, debt, accounts, schedule, then occurrence.

The [recurring payments workflow](../../src/workflows/recurring-payments/useRecurringActions.ts) runs the writes and refreshes the affected caches. For debt plans, the app limits what is due to the remaining debt balance.

## Notifications

Reminders are calculated in the app from open due dates and debt due dates by the [notifications workflow](../../src/workflows/notifications/reminders.ts). They are not stored, and there are no push notifications. A live repayment plan replaces the reminder of its debt. Only read, dismissed and snoozed choices are saved, in `reminder_states` through `set_reminder_states_checked`. Each choice belongs to a revision made of the due state, date, remaining amount and number of reversals, so a reminder returns when any of these change.

## Verification

Run `npm run lint`, `npm run build`, `npm test`, and `npm run test:e2e`. The browser suites use local mock data and exercise the same routes and write entry points as the app. After building, run `npx playwright test --config=playwright.pwa.config.ts` for the production worker.
