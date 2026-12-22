import { FormattedFigure } from '@/shared/ui/FormattedFigure'
import { Activity, TrendingDown, TrendingUp } from 'lucide-react'

import {
  compactReportCurrency,
  reportCurrency,
} from '@/features/reports/lib/reportFormat'
import type { MonthlyReport } from '@/features/reports/model/reports.types'
import { surface, surfaceNested } from '@/shared/ui/surfaces'

export function CashFlowOverviewSection({
  report,
}: {
  report: MonthlyReport
}) {
  const maximum = Math.max(report.incomeTotal, report.expenseTotal, 1)
  const incomeWidth = (report.incomeTotal / maximum) * 100
  const expenseWidth = (report.expenseTotal / maximum) * 100
  const savingsRate =
    report.incomeTotal > 0
      ? Math.round((report.netCashflow / report.incomeTotal) * 100)
      : null
  const burnRate =
    report.incomeTotal > 0
      ? Math.round((report.expenseTotal / report.incomeTotal) * 100)
      : null
  const pulseMessage =
    report.transactionCount === 0
      ? 'This month is still quiet. Record transactions to build your story.'
      : report.netCashflow >= 0
        ? 'You kept more money than you spent this month.'
        : 'Your pennies moved faster than they arrived. A calmer next month is within reach.'

  return (
    <section className="space-y-6">
      <article className={`${surface} p-5 sm:p-7`}>
        <div className="mb-7 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold tracking-[-0.02em] text-slate-950 sm:text-xl dark:text-white">
              Income vs. expense
            </h2>
            <p className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-400">
              Monthly cash flow comparison
            </p>
          </div>
          <p className="inline-flex w-fit items-center rounded-full bg-slate-900/[0.045] px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-white/[0.07] dark:text-slate-300">
            Flow: <span className="ml-1"><FormattedFigure value={compactReportCurrency.format(report.incomeTotal + report.expenseTotal)} /></span>
          </p>
        </div>

        <div className="space-y-6">
          <FlowBar
            color="bg-emerald-600 dark:bg-emerald-400"
            icon={TrendingUp}
            label="Income"
            value={report.incomeTotal}
            width={incomeWidth}
          />
          <FlowBar
            color="bg-rose-600 dark:bg-rose-400"
            icon={TrendingDown}
            label="Expense"
            value={report.expenseTotal}
            width={expenseWidth}
          />
        </div>
      </article>

      <article className={`${surface} p-5 sm:p-7`}>
        <div className="flex items-center gap-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-pink-500/10 text-pink-700 dark:bg-pink-400/15 dark:text-pink-300">
            <Activity className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
              Pulse check
            </p>
            <h2 className="text-xl font-semibold tracking-[-0.02em] text-slate-950 dark:text-white">
              Monthly efficiency
            </h2>
          </div>
        </div>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {pulseMessage}
        </p>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:max-w-md">
          <PulseMetric label="Savings rate" value={savingsRate} />
          <PulseMetric label="Burn rate" value={burnRate} />
        </div>
      </article>
    </section>
  )
}

function FlowBar({
  color,
  icon: Icon,
  label,
  value,
  width,
}: {
  color: string
  icon: typeof TrendingUp
  label: string
  value: number
  width: number
}) {
  return (
    <div>
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
          <Icon className="h-4 w-4 text-pink-700 dark:text-pink-400" aria-hidden="true" />
          {label}
        </span>
        <span className="text-sm font-semibold text-slate-950 dark:text-slate-100">
          <FormattedFigure value={reportCurrency.format(value)} />
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
        <div
          data-chart-mark={label.toLowerCase()}
          className={`h-full rounded-full motion-safe:transition-[width] motion-safe:duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${color}`}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  )
}

function PulseMetric({
  label,
  value,
}: {
  label: string
  value: number | null
}) {
  return (
    <div className={`${surfaceNested} p-4`}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <p className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-slate-950 dark:text-white">
        <FormattedFigure value={value === null ? 'N/A' : `${value}%`} />
      </p>
    </div>
  )
}
