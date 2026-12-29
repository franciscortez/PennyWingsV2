import { reportCategoryColors } from '@/features/reports/lib/reportStyles'
import { FormattedFigure } from '@/shared/ui/FormattedFigure'

import { compactReportCurrency } from '@/features/reports/lib/reportFormat'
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
    <section className="report-panel">
      <h2>Spending allocation</h2>
      {categories.length > 0 && <p className="report-note">The largest category fills the bar.</p>}
      {categories.length ? (
        <ul>
          {categories.map((category, index) => (
            <li className="report-bar" key={category.categoryId ?? category.categoryName}>
              <div className="report-line">
                <span>{category.categoryName}</span>
                <strong><FormattedFigure value={compactReportCurrency.format(category.total)} /></strong>
              </div>
              <div className="report-track" aria-hidden="true">
                <div
                  data-chart-mark="category"
                  className={reportCategoryColors[index % reportCategoryColors.length]}
                  style={{ width: `${(category.total / maximum) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="report-note">No expense allocation yet. Categories appear when this month has spending.</p>
      )}
    </section>
  )
}
