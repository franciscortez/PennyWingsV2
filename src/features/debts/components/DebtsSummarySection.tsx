import { AlertCircle, CheckCircle2, Clock } from 'lucide-react'

import { figure, textMuted } from '@/shared/ui/surfaces'

type DebtsSummarySectionProps = {
  dueSoonCount: number
  overdueCount: number
  totalOutstanding: number
  totalSettled: number
}

const currencyFormatter = new Intl.NumberFormat('en-PH', {
  currency: 'PHP',
  minimumFractionDigits: 2,
  style: 'currency',
})

export function DebtsSummarySection({
  dueSoonCount,
  overdueCount,
  totalOutstanding,
  totalSettled,
}: DebtsSummarySectionProps) {
  const totalTracked = totalOutstanding + totalSettled
  const overallPaidPercent =
    totalTracked > 0
      ? Math.min(100, Math.max(0, Math.round((totalSettled / totalTracked) * 100)))
      : 0

  return (
    <section
      aria-label="Debt summary metrics"
      className="pw-glass-card overflow-hidden rounded-[1.75rem]"
    >
      <div className="grid grid-cols-1 divide-y divide-slate-200/70 lg:grid-cols-[1.45fr_1fr] lg:divide-x lg:divide-y-0 dark:divide-slate-800/80">
        <div className="flex flex-col justify-between p-6 sm:p-7">
          <div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
                Total Outstanding
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-pink-500/10 text-pink-700 dark:bg-pink-400/15 dark:text-pink-300">
                <Clock size={15} aria-hidden="true" />
              </span>
            </div>

            <div
              className={`mt-3 text-3xl font-semibold leading-[1.06] tracking-[-0.03em] text-slate-950 sm:text-[2.5rem] dark:text-white ${figure}`}
            >
              {currencyFormatter.format(totalOutstanding)}
            </div>

            <p className={`mt-1.5 text-xs ${textMuted}`}>
              Current remaining liability
            </p>
          </div>

          <div className="mt-6">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className={`font-medium ${textMuted}`}>Overall payoff</span>
              <span className={`font-semibold text-slate-800 dark:text-slate-200 ${figure}`}>
                {overallPaidPercent}%
              </span>
            </div>
            <div
              className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800"
              role="progressbar"
              aria-label="Overall debt payoff progress"
              aria-valuenow={overallPaidPercent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-pink-600 transition-[width] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none dark:bg-pink-400"
                style={{ width: `${overallPaidPercent}%` }}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 divide-y divide-slate-200/70 bg-slate-50/60 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-1 lg:divide-x-0 lg:divide-y dark:divide-slate-800/80 dark:bg-slate-950/35">
          <div className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
                Payment Urgency
              </span>
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full ${
                  overdueCount > 0
                    ? 'bg-red-500/12 text-red-700 dark:bg-red-400/15 dark:text-red-300'
                    : dueSoonCount > 0
                      ? 'bg-amber-500/15 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300'
                      : 'bg-slate-500/10 text-slate-600 dark:bg-slate-400/10 dark:text-slate-300'
                }`}
              >
                <AlertCircle size={14} aria-hidden="true" />
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {overdueCount > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/12 px-2.5 py-1 text-xs font-semibold text-red-700 dark:bg-red-400/15 dark:text-red-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-red-600 dark:bg-red-400" aria-hidden="true" />
                  {overdueCount} Overdue
                </span>
              ) : null}
              {dueSoonCount > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-400/15 dark:text-amber-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500 dark:bg-amber-400" aria-hidden="true" />
                  {dueSoonCount} Due Soon
                </span>
              ) : null}
              {overdueCount === 0 && dueSoonCount === 0 ? (
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                  On Schedule
                </span>
              ) : null}
            </div>

            <p className={`mt-1.5 text-xs ${textMuted}`}>
              {overdueCount > 0
                ? 'Action required on overdue accounts'
                : dueSoonCount > 0
                  ? 'Upcoming payments due within 3 days'
                  : 'No immediate overdue balances'}
            </p>
          </div>

          <div className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
                Total Settled
              </span>
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
                <CheckCircle2 size={14} aria-hidden="true" />
              </span>
            </div>

            <div
              className={`mt-2 text-xl font-semibold tracking-[-0.02em] text-slate-950 sm:text-2xl dark:text-white ${figure}`}
            >
              {currencyFormatter.format(totalSettled)}
            </div>

            <p className={`mt-1 text-xs ${textMuted}`}>
              Repaid principal to date
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
