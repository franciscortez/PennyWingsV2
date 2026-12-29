import { FormattedFigure } from '@/shared/ui/FormattedFigure'

import {
  compactReportCurrency,
  reportCurrency,
} from '@/features/reports/lib/reportFormat'
import type { MonthlyReport } from '@/features/reports/model/reports.types'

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

  return (
    <section className="report-panel report-flow">
      <h2>Income vs. expense</h2>
      <FlowBar label="Income" value={report.incomeTotal} width={incomeWidth} />
      <FlowBar label="Expense" value={report.expenseTotal} width={expenseWidth} />
      <div className="report-line">
        <span>Total flow</span>
        <strong><FormattedFigure value={compactReportCurrency.format(report.incomeTotal + report.expenseTotal)} /></strong>
      </div>
      <div className="report-efficiency">
        <h2>Monthly efficiency</h2>
        <dl>
          <div className="report-line">
            <dt>Savings rate</dt>
            <dd>{savingsRate === null ? 'N/A' : `${savingsRate}%`}</dd>
          </div>
          <div className="report-line">
            <dt>Burn rate</dt>
            <dd>{burnRate === null ? 'N/A' : `${burnRate}%`}</dd>
          </div>
        </dl>
        <p className="report-note">
          {savingsRate === null
            ? 'Rates require income for this month.'
            : 'Burn rate is the share of income you spent.'}
        </p>
      </div>
    </section>
  )
}

function FlowBar({ label, value, width }: { label: string; value: number; width: number }) {
  return (
    <div className="report-bar">
      <div className="report-line">
        <span>{label}</span>
        <strong><FormattedFigure value={reportCurrency.format(value)} /></strong>
      </div>
      <div className="report-track" aria-hidden="true">
        <div data-chart-mark={label.toLowerCase()} style={{ width: `${width}%` }} />
      </div>
    </div>
  )
}
