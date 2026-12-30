import { useId } from 'react'

import { reportCurrency } from '@/shared/lib/currency'
import { FormattedFigure } from '@/shared/ui/FormattedFigure'

type DebtsSummarySectionProps = {
  dueSoonCount: number
  overdueCount: number
  totalOutstanding: number
  totalSettled: number
}

export function DebtsSummarySection({
  dueSoonCount,
  overdueCount,
  totalOutstanding,
  totalSettled,
}: DebtsSummarySectionProps) {
  const urgencyId = useId()
  const totalTracked = totalOutstanding + totalSettled
  const overallPaidPercent =
    totalTracked > 0
      ? Math.min(100, Math.max(0, Math.round((totalSettled / totalTracked) * 100)))
      : 0

  return (
    <section aria-label="Debt summary metrics" className="debt-overview">
      <div className="debt-balance">
        <h2>Total Outstanding</h2>
        <p className={totalOutstanding >= 1000000 ? 'debt-large' : undefined}>
          {totalOutstanding >= 1000000
            ? <FormattedFigure value={reportCurrency.format(totalOutstanding)} />
            : reportCurrency.format(totalOutstanding)}
        </p>
      </div>
      <div className="debt-payoff">
        <div><span>Overall payoff</span><strong>{overallPaidPercent}%</strong></div>
        <div className="debt-track" role="progressbar" aria-label="Overall debt payoff progress"
          aria-valuenow={overallPaidPercent} aria-valuemin={0} aria-valuemax={100}>
          <div style={{ width: overallPaidPercent + '%' }} />
        </div>
      </div>
      <div className="debt-settled">
        <h2>Total Settled</h2>
        <strong>
          {totalSettled >= 1000000
            ? <FormattedFigure value={reportCurrency.format(totalSettled)} />
            : reportCurrency.format(totalSettled)}
        </strong>
      </div>
      <div className="debt-urgency">
        <h2 id={urgencyId}>Payment Urgency</h2>
        <div role="status" aria-labelledby={urgencyId}>
          {overdueCount > 0 && <strong className="debt-overdue">{overdueCount} Overdue</strong>}
          {dueSoonCount > 0 && <strong className="debt-soon">{dueSoonCount} Due Soon</strong>}
          {overdueCount === 0 && dueSoonCount === 0 && <strong>On Schedule</strong>}
        </div>
      </div>
    </section>
  )
}
