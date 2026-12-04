import { reportCategoryColors } from '@/features/reports/lib/reportStyles'
import { FormattedFigure } from '@/shared/ui/FormattedFigure'
import { PieChart } from 'lucide-react'

import {
  compactReportCurrency,
} from '@/features/reports/lib/reportFormat'
import type { MonthlyReport } from '@/features/reports/model/reports.types'

export function CategoryAllocationSection({
  report,
}: {
  report: MonthlyReport
}) {
  const categories = report.categoryBreakdown.filter(
    (category) => category.type === 'expense',
  )
  const maximum = Math.max(...categories.map((category) => category.total), 1)

  return (
    <article className="h-full rounded-[2rem] border border-pink-100 bg-white shadow-wing dark:shadow-none p-4 sm:p-6 md:p-8 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-7 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-[1.25rem] bg-pink-50 text-pink-700 dark:bg-slate-850 dark:text-pink-400">
          <PieChart className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 max-w-full">
          <h2 className="text-xl font-semibold tracking-tighter text-slate-950 dark:text-white">
            Spending allocation
          </h2>
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
            By category
          </p>
        </div>
      </div>

      {categories.length ? (
        <div className="space-y-5">
          {categories.map((category, index) => (
            <div key={`${category.categoryId ?? category.categoryName}-${category.type}`}>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
                <span className="min-w-0 max-w-full [overflow-wrap:anywhere] text-sm font-semibold text-slate-700 dark:text-slate-350">
                  {category.categoryName}
                </span>
                <span className="min-w-0 max-w-full text-sm font-semibold text-slate-950 dark:text-slate-100">
                  <FormattedFigure value={compactReportCurrency.format(category.total)} />
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  data-chart-mark="category" className={`h-full rounded-full ${reportCategoryColors[index % reportCategoryColors.length]}`}
                  style={{ width: `${(category.total / maximum) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex min-h-56 flex-col items-center justify-center text-center">
          <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-pink-50 text-pink-700 dark:bg-slate-800 dark:text-pink-400">
            <PieChart className="h-8 w-8" aria-hidden="true" />
          </span>
          <p className="font-semibold text-slate-700 dark:text-slate-300">No expense allocation yet</p>
          <p className="mt-1 max-w-xs text-sm font-medium text-slate-600 dark:text-slate-400">
            Expense categories will appear when this month has spending.
          </p>
        </div>
      )}
    </article>
  )
}
