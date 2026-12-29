import { FormattedFigure } from '@/shared/ui/FormattedFigure'
import { compactReportCurrency, reportCurrency } from '@/features/reports/lib/reportFormat'
import type { MonthlyReport } from '@/features/reports/model/reports.types'

export function ReportSummarySection({ report }: { report: MonthlyReport }) {
  const net = reportCurrency.format(report.netCashflow)
  return (
    <section className="report-panel report-summary">
      <h2>Net cash flow</h2>
      <p className={net.length > 12 ? 'report-net report-long' : 'report-net'}>
        <FormattedFigure value={net} />
      </p>
      <p className="report-note">Income minus expenses, excluding fees.</p>
      <dl>
        <div className="report-line">
          <dt>Transactions</dt>
          <dd>{report.transactionCount.toLocaleString('en-PH')}</dd>
        </div>
        <div className="report-line">
          <dt>Transferred</dt>
          <dd><FormattedFigure value={compactReportCurrency.format(report.transferTotal)} /></dd>
        </div>
      </dl>
    </section>
  )
}
