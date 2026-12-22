import { FormattedFigure } from '@/shared/ui/FormattedFigure'
import {
  ArrowDownRight,
  ArrowUpRight,
  Landmark,
  ReceiptText,
  type LucideIcon,
} from 'lucide-react'

import { compactReportCurrency } from '@/features/reports/lib/reportFormat'
import type { MonthlyReport } from '@/features/reports/model/reports.types'
import { surface } from '@/shared/ui/surfaces'

export function ReportSummarySection({
  report,
}: {
  report: MonthlyReport
}) {
  const items = [
    {
      accent: 'emerald' as const,
      detail: 'Money added this month',
      icon: ArrowUpRight,
      label: 'Income',
      value: compactReportCurrency.format(report.incomeTotal),
    },
    {
      accent: 'rose' as const,
      detail: 'Recorded spending',
      icon: ArrowDownRight,
      label: 'Expenses',
      value: compactReportCurrency.format(report.expenseTotal),
    },
    {
      accent: 'pink' as const,
      detail: report.netCashflow >= 0 ? 'Positive cash flow' : 'Negative cash flow',
      icon: Landmark,
      label: 'Net cash flow',
      value: compactReportCurrency.format(report.netCashflow),
    },
    {
      accent: 'violet' as const,
      detail: `${compactReportCurrency.format(report.transferTotal)} transferred`,
      icon: ReceiptText,
      label: 'Transactions',
      value: String(report.transactionCount),
    },
  ]

  return (
    <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {items.map((item) => (
        <SummaryCard key={item.label} {...item} />
      ))}
    </section>
  )
}

function SummaryCard({
  accent,
  detail,
  icon: Icon,
  label,
  value,
}: {
  accent: 'emerald' | 'pink' | 'rose' | 'violet'
  detail: string
  icon: LucideIcon
  label: string
  value: string
}) {
  const styles = {
    emerald: 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300',
    pink: 'bg-pink-500/12 text-pink-700 dark:bg-pink-400/15 dark:text-pink-300',
    rose: 'bg-rose-500/12 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300',
    violet: 'bg-slate-500/10 text-slate-700 dark:bg-slate-400/15 dark:text-slate-300',
  }

  return (
    <article className={`${surface} flex flex-col justify-between p-4 sm:p-5`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
          {label}
        </p>
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${styles[accent]}`}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <div className="mt-3 min-w-0">
        <p className="min-w-0 max-w-full [overflow-wrap:anywhere] text-2xl font-semibold tracking-[-0.02em] text-slate-950 sm:text-[1.75rem] dark:text-white">
          <FormattedFigure value={value} />
        </p>
        <p className="mt-1 min-w-0 max-w-full [overflow-wrap:anywhere] text-xs font-medium text-slate-600 dark:text-slate-400">
          {detail}
        </p>
      </div>
    </article>
  )
}
