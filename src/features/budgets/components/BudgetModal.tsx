import { fieldLabel } from '@/shared/ui/fieldStyles'
import { MonitoringChoices, PlanAmount } from '@/shared/ui/MonitoringFields'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { useState, type FormEvent } from 'react'

import {
  ModalActions,
  ModalShell,
  type ModalMode,
} from '@/shared/ui/MonitoringControls'
import { alerts } from '@/shared/lib/alert'
import { budgetSchema } from '@/features/budgets/model/budgets.schema'
import { getZodErrorMessage } from '@/shared/lib/zodError'
import type { Budget, BudgetFormValues, BudgetPeriod } from '@/features/budgets/model/budgets.types'
import type { TransactionCategory } from '@/features/categories/model'

const periodOptions: Array<{ label: string; value: BudgetPeriod }> = [
  { label: 'Weekly', value: 'weekly' },
  { label: 'Monthly', value: 'monthly' },
  { label: 'Yearly', value: 'yearly' },
]

type BudgetModalProps = {
  budget: Budget | null
  categories: TransactionCategory[]
  mode: ModalMode
  onClose: () => void
  onSubmit: (values: BudgetFormValues) => Promise<boolean>
  saving: boolean
}

export function BudgetModal({
  budget,
  categories,
  mode,
  onClose,
  onSubmit,
  saving,
}: BudgetModalProps) {
  const [categoryId, setCategoryId] = useState(budget?.categoryId ?? '')
  const [limitAmount, setLimitAmount] = useState(
    budget ? String(budget.limitAmount) : '',
  )
  const [period, setPeriod] = useState<BudgetPeriod>(budget?.period ?? 'monthly')
  const formId = 'budget-form'

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const result = budgetSchema.safeParse({
      categoryId,
      limitAmount,
      period,
    })

    if (!result.success) {
      const message = getZodErrorMessage(result.error, 'Invalid budget.')
      alerts.warning(message)
      return
    }

    await onSubmit(result.data)
  }

  return (
    <ModalShell
      actions={
        <ModalActions
          formId={formId}
          saving={saving}
          submitLabel={mode === 'edit' ? 'Save budget' : 'Create budget'}
          waitingLabel={mode === 'edit' ? 'Saving...' : 'Creating...'}
          onClose={onClose}
        />
      }
      saving={saving}
      title={mode === 'edit' ? 'Edit budget' : 'New budget'}
      onClose={onClose}
    >
      <form id={formId} onSubmit={handleSubmit} className="plan-form space-y-5">
        <PlanAmount id="budget-limit" label="Limit" value={limitAmount} onChange={setLimitAmount} />
        <div>
          <p className={`mb-2 ${fieldLabel}`}>Period</p>
          <SegmentedControl label="Period" options={periodOptions} value={period} onChange={setPeriod} />
        </div>
        <MonitoringChoices
          id="budget-category"
          label="Category"
          searchLabel="Search categories"
          value={categoryId}
          options={categories.map(category => ({ value: category.id, label: category.name }))}
          onChange={setCategoryId}
        />
      </form>
    </ModalShell>
  )
}
