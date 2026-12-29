import type { FormEventHandler, ReactNode } from 'react'
import type { FieldErrors, UseFormRegisterReturn } from 'react-hook-form'
import { LoaderCircle } from 'lucide-react'

import { debtModalPanel } from '@/features/debts/lib/debtStyles'
import type { DebtType, DebtUpdateValues } from '@/features/debts/model/debts.types'
import { AppButton } from '@/shared/ui/Button'
import { fieldError, fieldHint, fieldInput, fieldLabel, fieldTextarea } from '@/shared/ui/fieldStyles'
import { ModalFrame } from '@/shared/ui/ModalFrame'
import './debtFormSheet.css'

const debtTypes: Array<{ id: DebtType; label: string }> = [
  { id: 'bnpl', label: 'BNPL' },
  { id: 'credit_card', label: 'Credit Card' },
  { id: 'personal_loan', label: 'Personal Loan' },
  { id: 'other', label: 'Other' },
]

type DebtFormSheetProps = {
  editingProvider?: string
  errors: FieldErrors<DebtUpdateValues>
  register: (name: keyof DebtUpdateValues) => UseFormRegisterReturn
  onClose: () => void
  onSubmit: FormEventHandler<HTMLFormElement>
  saving: boolean
  suggestions?: ReactNode
  amountField?: ReactNode
}

export function DebtFormSheet({
  editingProvider,
  errors,
  register,
  onClose,
  onSubmit,
  saving,
  suggestions,
  amountField,
}: DebtFormSheetProps) {
  const editing = editingProvider !== undefined
  const formId = editing ? 'edit-debt-form' : 'add-debt-form'
  const prefix = editing ? 'edit-' : ''
  const providerId = prefix + 'provider-name'
  const dateId = prefix + 'due-date'
  const noteId = prefix + 'debt-note'
  const action = editing ? 'Save Changes' : 'Create Debt'

  return (
    <ModalFrame
      mobilePresentation="sheet"
      title={editing ? `Edit ${editingProvider}` : 'Add New Debt'}
      onClose={onClose}
      closeLabel={editing ? 'Close edit debt dialog' : 'Close add debt dialog'}
      closeDisabled={saving}
      panelClassName={`${debtModalPanel} debt-form-sheet`}
      actions={
        <div className="debt-form-actions">
          <AppButton variant="secondary" type="button" onClick={onClose} disabled={saving}>
            Cancel
          </AppButton>
          <AppButton type="submit" form={formId} disabled={saving}>
            {saving && <LoaderCircle className="size-4 shrink-0 motion-safe:animate-spin" aria-hidden="true" />}
            {saving ? (editing ? 'Saving…' : 'Creating…') : action}
          </AppButton>
        </div>
      }
    >
      <form id={formId} onSubmit={onSubmit} aria-busy={saving}>
        <fieldset className="min-w-0 space-y-5" disabled={saving}>
          <div>
            <label htmlFor={providerId} className={fieldLabel}>Provider or Creditor Name</label>
            <input
              id={providerId}
              type="text"
              autoComplete="off"
              placeholder="e.g. Atome, SPayLater, BDO"
              className={fieldInput(Boolean(errors.provider_name), 'mt-2 px-3')}
              aria-invalid={Boolean(errors.provider_name)}
              aria-describedby={errors.provider_name ? providerId + '-error' : undefined}
              {...register('provider_name')}
            />
            {errors.provider_name && (
              <p id={providerId + '-error'} role="alert" className={`mt-1.5 ${fieldError}`}>
                {errors.provider_name.message}
              </p>
            )}
            {suggestions}
          </div>
          {amountField}
          <fieldset className="min-w-0" role="radiogroup" aria-label="Debt type">
            <legend className={`mb-2 ${fieldLabel}`}>Debt Type</legend>
            <div className="debt-form-types">
              {debtTypes.map(({ id, label }) => (
                <label key={id}>
                  <input type="radio" value={id} {...register('debt_type')} />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor={dateId} className={fieldLabel}>Due Date (Optional)</label>
            <input
              id={dateId}
              type="date"
              autoComplete="off"
              className={fieldInput(Boolean(errors.due_date), 'mt-2 min-w-0 px-3')}
              aria-describedby={dateId + '-hint'}
              {...register('due_date')}
            />
            <p id={dateId + '-hint'} className={`mt-1.5 ${fieldHint}`}>
              Set a date for due and overdue reminders.
            </p>
          </div>
          <div>
            <label htmlFor={noteId} className={fieldLabel}>Note or Reference (Optional)</label>
            <textarea
              id={noteId}
              rows={2}
              placeholder="e.g. Phone installment plan"
              className={fieldTextarea(Boolean(errors.note), 'mt-2 block min-h-20 px-3')}
              aria-invalid={Boolean(errors.note)}
              aria-describedby={errors.note ? noteId + '-error' : undefined}
              {...register('note')}
            />
            {errors.note && (
              <p id={noteId + '-error'} role="alert" className={`mt-1.5 ${fieldError}`}>
                {errors.note.message}
              </p>
            )}
          </div>
        </fieldset>
      </form>
    </ModalFrame>
  )
}
