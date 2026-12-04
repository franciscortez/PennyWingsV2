# Domain Map

- **Auth/profile:** Supabase sessions via `AuthContext`/`authService`; email, Google, recovery, profile, password, and deletion flows.
- **Accounts:** cards and wallets map to card/wallet/cash/lent models; create, edit, archive/restore/delete, summaries, invitations, joining, roles, and removal.
- **Shared access:** account rows retain ownership; memberships grant viewer/transactor access to shareable cards and non-cash/non-lent wallets. RPCs secure invitation codes and eligibility.
- **Transactions:** income, expense, withdrawal, and transfer via cash/card/e-wallet. Checked RPCs lock sources, validate access/categories/funds, preserve symmetry, and record shared actors on owner ledgers. Hooks invalidate transactions, accounts, dashboard, and reports.
- **Debts:** account-linked repayments create expense transactions through a private database trigger, with a unique `debt_payment_id` link and Debt Repayment category. Only zero-balance Archived debts can be removed from the table. Activity opens the linked repayment directly, including for a removed debt. A reversal refunds the original account, removes the linked expense, and returns a removed debt to Active when the balance reopens.
- **Dashboard/sidebar:** query-backed accessible-account totals, monthly stats, progress, recent activity, and profile summaries.
- **Budgets and goals:** budgets own weekly, monthly and yearly spending limits. Goals use manual progress or linked account balances. The Monitoring workflow combines both features and their summary for the route. Account, transaction and debt writes refresh Monitoring as needed.
- **Reports:** cash flow, category allocation, snapshots, and saved months. Lent balances appear in snapshots but not available cash totals.
- **Assistant:** bounded Zod history reaches an authenticated Edge Function that builds RLS-visible financial context and returns sanitized OpenRouter results.
