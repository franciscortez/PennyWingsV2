import { FormattedFigure } from '@/shared/ui/FormattedFigure'
import { Banknote, CreditCard, HandCoins, Wallet } from 'lucide-react'

import { AccountLogoChip, getAccountLogo } from '@/features/accounts'
import { reportCurrency } from '@/features/reports/lib/reportFormat'
import type { MonthlyReport, ReportAccountSnapshot } from '@/features/reports/model/reports.types'

export function AccountSnapshotSection({
  report,
}: {
  report: MonthlyReport
}) {
  return (
    <section className="report-panel">
      <h2>Account snapshot</h2>
      <p className="report-note">Reconstructed closing balances for the month.</p>
      {report.accountSnapshot.length ? (
        <div className="report-accounts">
          {report.accountSnapshot.map((account) => (
            <AccountCard key={`${account.kind}-${account.id}`} account={account} />
          ))}
        </div>
      ) : (
        <p className="report-note">
          No account balances were captured.
        </p>
      )}
    </section>
  )
}

function AccountCard({ account }: { account: ReportAccountSnapshot }) {
  const Icon =
    account.kind === 'card'
      ? CreditCard
      : account.kind === 'cash'
        ? Banknote
        : account.kind === 'lent'
          ? HandCoins
          : Wallet

  const logo = getAccountLogo({
    accountType: account.accountType ?? '',
    color: account.color ?? '',
    kind: account.kind,
    name: account.name,
  })

  return (
    <article className="report-account">
      <AccountLogoChip
        logo={logo}
        fallback={
          <span className="flex h-10 w-full items-center justify-center rounded-xl bg-white text-pink-700 dark:bg-slate-800 dark:text-pink-400">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        }
      />
      <div className="report-line">
        <div className="flex flex-wrap items-center gap-2">
          <p className="min-w-0 max-w-full [overflow-wrap:anywhere] text-sm font-semibold text-slate-800 dark:text-slate-200">{account.name}</p>
          {!account.isActive ? (
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
              Archived
            </span>
          ) : null}
        </div>
        <p className="font-semibold">
          <FormattedFigure value={reportCurrency.format(account.balance)} />
        </p>
      </div>
    </article>
  )
}
