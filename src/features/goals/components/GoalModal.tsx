import { fieldHint, fieldInput, fieldLabel } from '@/shared/ui/fieldStyles'
import { MonitoringChoices, PlanAmount } from '@/shared/ui/MonitoringFields'
import { useState, type FormEvent } from 'react'

import {
  ModalActions,
  ModalShell,
  type ModalMode,
} from '@/shared/ui/MonitoringControls'
import { reportCurrency as currency } from '@/shared/lib/currency'
import { alerts } from '@/shared/lib/alert'
import { goalSchema } from '@/features/goals/model/goals.schema'
import { getZodErrorMessage } from '@/shared/lib/zodError'
import type { Account } from '@/features/accounts/model'
import type { Goal, GoalFormValues } from '@/features/goals/model/goals.types'

type GoalModalProps = {
  accounts: Account[]
  goal: Goal | null
  mode: ModalMode
  onClose: () => void
  onSubmit: (values: GoalFormValues) => Promise<boolean>
  optionsLoading?: boolean
  optionsUnavailable?: boolean
  saving: boolean
}

export function GoalModal({
  accounts,
  goal,
  mode,
  onClose,
  onSubmit,
  optionsLoading = false,
  optionsUnavailable = false,
  saving,
}: GoalModalProps) {
  const initialLinkedValue = goal?.linkedCardId
    ? `card:${goal.linkedCardId}`
    : goal?.linkedWalletId
      ? `wallet:${goal.linkedWalletId}`
      : 'none'
  const [name, setName] = useState(goal?.name ?? '')
  const [targetAmount, setTargetAmount] = useState(
    goal ? String(goal.targetAmount) : '',
  )
  const [currentAmount, setCurrentAmount] = useState(
    goal ? String(goal.currentAmount) : '0',
  )
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? '')
  const [linkedValue, setLinkedValue] = useState(initialLinkedValue)
  const formId = 'goal-form'
  const sources = accounts.map(account => ({
    value: `${account.kind === 'card' ? 'card' : 'wallet'}:${account.id}`,
    label: account.name,
    balance: currency.format(account.balance),
  }))
  const missingLink = initialLinkedValue !== 'none' && !sources.some(source => source.value === initialLinkedValue)
  const sourceStatus = optionsLoading
    ? 'Loading accounts…'
    : missingLink && linkedValue === initialLinkedValue
      ? 'The linked account is unavailable. Saving will keep the link unless you change the source.'
      : optionsUnavailable ? 'Accounts are unavailable. You can still track savings manually.' : null

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return

    const [linkedKind, linkedId] = linkedValue.split(':')
    const result = goalSchema.safeParse({
      currentAmount,
      linkedCardId: linkedKind === 'card' ? linkedId : null,
      linkedWalletId: linkedKind === 'wallet' ? linkedId : null,
      name,
      targetAmount,
      targetDate: targetDate || null,
    })

    if (!result.success) {
      const message = getZodErrorMessage(result.error, 'Invalid goal.')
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
          submitLabel={mode === 'edit' ? 'Save goal' : 'Create goal'}
          waitingLabel={mode === 'edit' ? 'Saving...' : 'Creating...'}
          onClose={onClose}
        />
      }
      saving={saving}
      title={mode === 'edit' ? 'Edit goal' : 'New goal'}
      onClose={onClose}
    >
      <form id={formId} onSubmit={handleSubmit} className="plan-form space-y-5">
        <div>
          <label htmlFor="goal-name" className={`mb-2 block ${fieldLabel}`}>Goal name</label>
          <input
            id="goal-name"
            name="goal-name"
            autoComplete="off"
            type="text"
            value={name}
            onChange={event => setName(event.target.value)}
            className={fieldInput(false, 'min-w-0 rounded-xl')}
            placeholder="Emergency fund"
          />
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-4">
          <PlanAmount id="goal-target" label="Target" value={targetAmount} onChange={setTargetAmount} />
          <PlanAmount id="goal-current" label="Saved" value={currentAmount} onChange={setCurrentAmount} />
        </div>
        <div className="min-w-0">
          <label htmlFor="goal-date" className={`mb-2 block ${fieldLabel}`}>Target date</label>
          <input
            id="goal-date"
            name="goal-date"
            autoComplete="off"
            type="date"
            value={targetDate}
            onChange={event => setTargetDate(event.target.value)}
            className={fieldInput(false, 'min-w-0 max-w-full rounded-xl')}
          />
        </div>
        {sourceStatus && <p role="status" className={fieldHint}>{sourceStatus}</p>}
        <MonitoringChoices
          id="goal-link"
          label="Tracking source"
          searchLabel="Search accounts"
          value={linkedValue}
          options={[
            { value: 'none', label: 'Manual saved amount' },
            ...(missingLink ? [{
              value: initialLinkedValue,
              label: goal?.linkedAccount?.name || (goal?.linkedCardId ? 'Current bank card' : 'Current wallet'),
            }] : []),
            ...sources,
          ]}
          onChange={setLinkedValue}
        />
      </form>
    </ModalShell>
  )
}
