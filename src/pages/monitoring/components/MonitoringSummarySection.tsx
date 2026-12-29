import { FormattedFigure } from '@/shared/ui/FormattedFigure'
import { compactReportCurrency as compactCurrency } from '@/shared/lib/currency'
import type { MonitoringData } from '@/workflows/monitoring/monitoring.types'

type MonitoringSummarySectionProps = {
  budgetCount: number
  goalCount: number
  linkedGoalCount: number
  summary: MonitoringData['summary']
}

export function MonitoringSummarySection({
  budgetCount,
  goalCount,
  linkedGoalCount,
  summary,
}: MonitoringSummarySectionProps) {
  const total = budgetCount + goalCount
  return (
    <section className="plans-summary" aria-label="Plan summary">
      <div className="plans-totals">
        <div>
          <h2>Budget used</h2>
          <strong>{summary.averageBudgetProgress}%</strong>
          <p>
            <FormattedFigure value={compactCurrency.format(summary.budgetSpentTotal)} />
            {' of '}
            <FormattedFigure value={compactCurrency.format(summary.budgetLimitTotal)} />
          </p>
        </div>
        <div>
          <h2>Goal progress</h2>
          <strong>{summary.averageGoalProgress}%</strong>
          <p><FormattedFigure value={compactCurrency.format(summary.goalCurrentTotal)} /> saved</p>
        </div>
      </div>
      <dl className="plans-counts">
        <div>
          <dt>Active plans</dt>
          <dd>
            {total}
            <span className="sr-only"> ({budgetCount} {budgetCount === 1 ? 'budget' : 'budgets'}, {goalCount} {goalCount === 1 ? 'goal' : 'goals'})</span>
          </dd>
        </div>
        <div><dt>Linked goals</dt><dd>{linkedGoalCount}</dd></div>
        <div><dt><span className="sr-only">Goals </span>Due within 30 days</dt><dd>{summary.dueSoonGoals}</dd></div>
      </dl>
    </section>
  )
}
