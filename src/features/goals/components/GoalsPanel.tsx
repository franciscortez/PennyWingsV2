import { FormattedFigure } from '@/shared/ui/FormattedFigure'
import { Target } from 'lucide-react'

import {
  ActionButtons,
  CardSkeletonGrid,
  EmptyPanel,
} from '@/shared/ui/MonitoringControls'
import { compactReportCurrency as compactCurrency, reportCurrency as currency } from '@/shared/lib/currency'
import { formatDate, getDaysLeftLabel } from '@/features/goals/lib/goal-format'
import type { Goal } from '@/features/goals/model/goals.types'

type GoalsPanelProps = {
  deletingId: string | null
  goals: Goal[]
  loading: boolean
  onCreate: () => void
  onDelete: (goal: Goal) => void
  onEdit: (goal: Goal) => void
}

export function GoalsPanel({
  deletingId,
  goals,
  loading,
  onCreate,
  onDelete,
  onEdit,
}: GoalsPanelProps) {
  if (loading) {
    return <CardSkeletonGrid />
  }

  if (!goals.length) {
    return (
      <EmptyPanel
        actionLabel="New goal"
        description="Set target amounts and optionally link them to an account balance."
        icon={Target}
        title="No goals yet"
        onAction={onCreate}
      />
    )
  }

  return (
    <section className="plans-list" aria-label="Goals">
      {goals.map((goal) => (
        <GoalCard
          key={goal.id}
          deleting={deletingId === goal.id}
          goal={goal}
          onDelete={onDelete}
          onEdit={onEdit}
        />
      ))}
    </section>
  )
}

function GoalCard({
  deleting,
  goal,
  onDelete,
  onEdit,
}: {
  deleting: boolean
  goal: Goal
  onDelete: (goal: Goal) => void
  onEdit: (goal: Goal) => void
}) {
  return (
    <article className="plan-item">
      <div className="plan-heading">
        <div>
          <h2>{goal.name}</h2>
          <p>{getDaysLeftLabel(goal.daysLeft)}</p>
        </div>
        <ActionButtons
          deleting={deleting}
          deleteLabel="Delete goal"
          editLabel="Edit goal"
          onDelete={() => onDelete(goal)}
          onEdit={() => onEdit(goal)}
        />
      </div>
      <dl className="plan-values">
        <div>
          <dt>Saved</dt>
          <dd><FormattedFigure value={compactCurrency.format(goal.currentAmount)} /></dd>
        </div>
        <div>
          <dt>Target</dt>
          <dd><FormattedFigure value={currency.format(goal.targetAmount)} /></dd>
        </div>
      </dl>
      <div
        role="progressbar"
        aria-label={`${goal.name} savings progress`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={goal.progress}
      >
        <div style={{ width: `${goal.progress}%` }} />
      </div>
      <div className="plan-status">
        <p><FormattedFigure value={currency.format(goal.remainingAmount)} /> remaining</p>
        <strong>{goal.progress}%</strong>
      </div>
      <dl className="plan-details">
        <div>
          <dt>Tracking source</dt>
          <dd>{goal.linkedAccount ? `${goal.linkedAccount.name} balance` : 'Manual saved amount'}</dd>
        </div>
        <div><dt>Target date</dt><dd>{formatDate(goal.targetDate)}</dd></div>
      </dl>
    </article>
  )
}
