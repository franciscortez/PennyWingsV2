import { FormattedFigure } from '@/shared/ui/FormattedFigure'
import { ReceiptText } from 'lucide-react'

import {
  ActionButtons,
  CardSkeletonGrid,
  EmptyPanel,
} from '@/shared/ui/MonitoringControls'
import { reportCurrency as currency } from '@/shared/lib/currency'
import { formatPeriod } from '@/features/budgets/lib/budget-format'
import type { Budget } from '@/features/budgets/model/budgets.types'

type BudgetsPanelProps = {
  budgets: Budget[]
  deletingId: string | null
  loading: boolean
  onCreate: () => void
  onDelete: (budget: Budget) => void
  onEdit: (budget: Budget) => void
}

export function BudgetsPanel({
  budgets,
  deletingId,
  loading,
  onCreate,
  onDelete,
  onEdit,
}: BudgetsPanelProps) {
  if (loading) {
    return <CardSkeletonGrid />
  }

  if (!budgets.length) {
    return (
      <EmptyPanel
        actionLabel="New budget"
        description="Choose expense categories and set limits to monitor spending."
        icon={ReceiptText}
        title="No budgets yet"
        onAction={onCreate}
      />
    )
  }

  return (
    <section className="plans-list" aria-label="Budgets">
      {budgets.map((budget) => (
        <BudgetCard
          key={budget.id}
          budget={budget}
          deleting={deletingId === budget.id}
          onDelete={onDelete}
          onEdit={onEdit}
        />
      ))}
    </section>
  )
}

function BudgetCard({
  budget,
  deleting,
  onDelete,
  onEdit,
}: {
  budget: Budget
  deleting: boolean
  onDelete: (budget: Budget) => void
  onEdit: (budget: Budget) => void
}) {
  const overBudget = budget.remainingAmount < 0

  return (
    <article className="plan-item" data-over-budget={overBudget}>
      <div className="plan-heading">
        <div>
          <h2>{budget.category?.name ?? 'Uncategorized'}</h2>
          <p>{formatPeriod(budget.period)} limit</p>
        </div>
        <ActionButtons
          deleting={deleting}
          deleteLabel="Delete budget"
          editLabel="Edit budget"
          onDelete={() => onDelete(budget)}
          onEdit={() => onEdit(budget)}
        />
      </div>
      <dl className="plan-values">
        <div>
          <dt>Spent</dt>
          <dd><FormattedFigure value={currency.format(budget.spentAmount)} /></dd>
        </div>
        <div>
          <dt>Limit</dt>
          <dd><FormattedFigure value={currency.format(budget.limitAmount)} /></dd>
        </div>
      </dl>
      <div
        role="progressbar"
        aria-label={`${budget.category?.name ?? 'Uncategorized'} budget usage`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={budget.progress}
      >
        <div style={{ width: `${budget.progress}%` }} />
      </div>
      <div className="plan-status">
        <p>{overBudget
          ? `Over by ${currency.format(Math.abs(budget.remainingAmount))}`
          : `${currency.format(budget.remainingAmount)} remaining`}</p>
        <strong>{budget.progress}%</strong>
      </div>
    </article>
  )
}
