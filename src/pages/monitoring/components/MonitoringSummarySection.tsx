import { FormattedFigure } from '@/shared/ui/FormattedFigure'
import { Flag, Gauge, Target, WalletCards, type LucideIcon } from 'lucide-react'

import { compactReportCurrency as compactCurrency } from '@/shared/lib/currency'
import { surface } from '@/shared/ui/surfaces'
import type { MonitoringData } from '@/workflows/monitoring/monitoring.types'

type MonitoringSummarySectionProps = {
  budgetCount: number
  goalCount: number
  linkedGoalCount: number
  loading: boolean
  summary: MonitoringData['summary']
}

export function MonitoringSummarySection({
  budgetCount,
  goalCount,
  linkedGoalCount,
  loading,
  summary,
}: MonitoringSummarySectionProps) {
  return (
    <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <SummaryCard
        icon={Gauge}
        label="Budget used"
        value={loading ? '...' : `${summary.averageBudgetProgress}%`}
        detail={
          loading
            ? 'Loading limits'
            : `${compactCurrency.format(summary.budgetSpentTotal)} of ${compactCurrency.format(summary.budgetLimitTotal)}`
        }
      />
      <SummaryCard
        icon={Target}
        label="Goal progress"
        value={loading ? '...' : `${summary.averageGoalProgress}%`}
        detail={
          loading
            ? 'Loading goals'
            : `${compactCurrency.format(summary.goalCurrentTotal)} saved`
        }
      />
      <SummaryCard
        icon={Flag}
        label="Active plans"
        value={loading ? '...' : String(budgetCount + goalCount)}
        detail={`${budgetCount} budgets, ${goalCount} goals`}
      />
      <SummaryCard
        icon={WalletCards}
        label="Linked goals"
        value={loading ? '...' : String(linkedGoalCount)}
        detail={`${summary.dueSoonGoals} due in 30 days`}
      />
    </section>
  )
}

function SummaryCard({
  detail,
  icon: Icon,
  label,
  value,
}: {
  detail: string
  icon: LucideIcon
  label: string
  value: string
}) {
  return (
    <article className={`${surface} flex flex-col justify-between p-4 sm:p-5`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
          {label}
        </p>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-pink-500/10 text-pink-700 dark:bg-pink-400/15 dark:text-pink-300">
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
