import { ArrowDownLeft, ArrowUpRight, CreditCard, History } from 'lucide-react'
import { Link } from 'react-router'
import { FormattedFigure } from '@/shared/ui/FormattedFigure'
import { compactReportCurrency, reportCurrency } from '@/shared/lib/currency'
import type { DashboardMonthlyStats } from '@/features/dashboard/model/dashboard.types'

type CardsSectionProps = {
  loading: boolean
  monthlyStats: DashboardMonthlyStats
  savingsRate: number
  totalBalance: number
}

export function CardsSection({ loading, monthlyStats, savingsRate, totalBalance }: CardsSectionProps) {
  const balance = reportCurrency.format(totalBalance)
  return (
    <section aria-label="Financial overview" className="dash-overview">
      <article>
        <h2>Total Net Worth</h2>
        <p data-dashboard-balance className={balance.length > 13 ? 'dash-long' : undefined}>
          <FormattedFigure value={loading ? 'Loading...' : balance} />
        </p>
        <div className="dash-flows">
          <div>
            <div><ArrowDownLeft aria-hidden="true" /><span>Monthly Income</span></div>
            <p className={monthlyStats.income >= 10000000 ? 'dash-long' : undefined}><FormattedFigure value={loading ? 'Loading...' : compactReportCurrency.format(monthlyStats.income)} /></p>
          </div>
          <div>
            <div><ArrowUpRight aria-hidden="true" /><span>Monthly Expenses</span></div>
            <p className={monthlyStats.expenses >= 10000000 ? 'dash-long' : undefined}><FormattedFigure value={loading ? 'Loading...' : compactReportCurrency.format(monthlyStats.expenses)} /></p>
          </div>
        </div>
        <div className="dash-rate">
          <span>Savings Rate</span>
          <strong>{loading ? '...' : `${savingsRate}%`}</strong>
        </div>
      </article>
      <div className="dash-actions">
        <Link to="/accounts"><CreditCard aria-hidden="true" />Accounts</Link>
        <Link to="/transactions"><History aria-hidden="true" />Activity</Link>
      </div>
    </section>
  )
}
