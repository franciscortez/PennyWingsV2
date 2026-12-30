import { useId, useState, type FormEvent, type RefObject } from 'react'

import { reportCurrency } from '@/shared/lib/currency'
import { AppButton, ModalFrame, fieldError, fieldHint, fieldInput, fieldLabel, fieldTextarea } from '@/shared/ui'
import { appModalPanel } from '@/shared/ui/appDesignStyles'
import { MoneyInput } from '@/shared/ui/MoneyInput'
import { useSheetSubmit } from '@/features/recurring/hooks/useSheetSubmit'
import { moneyField, type OccurrenceEdit, type RecurringOccurrence, type RecurringSchedule } from '@/features/recurring/model'
import './recurringSheet.css'

type OccurrenceSheetProps = {
  schedule: RecurringSchedule
  occurrence: RecurringOccurrence
  returnFocusRef?: RefObject<HTMLElement | null>
  onClose: () => void
  onSave: (edit: OccurrenceEdit) => Promise<void>
}

export function OccurrenceSheet({ occurrence, onClose, onSave, returnFocusRef, schedule }: OccurrenceSheetProps) {
  const id = useId()
  const [version] = useState(schedule.version)
  const [amount, setAmount] = useState(String(occurrence.amount))
  const [dueDate, setDueDate] = useState(occurrence.dueDate)
  const [note, setNote] = useState(occurrence.note ?? '')
  const { error, ready, saving, submit } = useSheetSubmit('Could not update this payment. Try again.')
  const parsed = moneyField.safeParse(amount)
  const amountError = !parsed.success ? parsed.error.issues[0].message
    : parsed.data <= occurrence.paidAmount ? `Enter more than the ${reportCurrency.format(occurrence.paidAmount)} already paid.` : null
  const dateError = dueDate >= '1900-01-01' && dueDate <= '9999-12-31' ? null : 'Enter a valid due date.'

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (amountError || dateError || !parsed.success) {
      document.getElementById(`${id}-${dateError ? 'date' : 'amount'}`)?.focus()
      return
    }
    void submit(() => onSave({ id: occurrence.id, version, dueDate, amount: parsed.data, note: note.trim() || null }))
  }

  return (
    <ModalFrame
      mobilePresentation="sheet"
      title="Change only this payment"
      description="Other payments in this schedule keep their dates and amounts."
      closeLabel="Close payment changes"
      closeDisabled={saving}
      onClose={onClose}
      returnFocusRef={returnFocusRef}
      panelClassName={`${appModalPanel} recurring-sheet max-w-xl`}
      actions={(
        <>
          {error && <p className={`mb-2 ${fieldError}`} role="alert">{error}</p>}
          <div className="recurring-actions">
            <AppButton type="button" variant="secondary" disabled={saving} onClick={onClose}>Cancel</AppButton>
            <AppButton type="submit" form={id} disabled={!ready}>{saving ? 'Saving…' : 'Save changes'}</AppButton>
          </div>
        </>
      )}
    >
      <form id={id} noValidate method="post" onSubmit={handleSubmit} aria-label="Change only this payment">
        <fieldset className="recurring-fields" disabled={saving}>
          <p className={`recurring-wide ${fieldHint}`} dir="auto">{schedule.name} · payment #{occurrence.sequence}</p>
          <div>
            <label className={fieldLabel} htmlFor={`${id}-date`}>Due date</label>
            <input id={`${id}-date`} type="date" value={dueDate} min="1900-01-01" max="9999-12-31" required
              onChange={event => setDueDate(event.target.value)} aria-invalid={Boolean(dateError)}
              aria-describedby={dateError ? `${id}-date-error` : undefined}
              className={fieldInput(Boolean(dateError), 'min-w-0 rounded-xl px-3')} />
            {dateError && <p role="alert" id={`${id}-date-error`} className={fieldError}>{dateError}</p>}
          </div>
          <div>
            <label className={fieldLabel} htmlFor={`${id}-amount`}>Amount (PHP)</label>
            <div className="relative">
              <span aria-hidden="true" className="recurring-peso">₱</span>
              <MoneyInput id={`${id}-amount`} value={amount} onValueChange={setAmount} required autoComplete="off"
                aria-invalid={Boolean(amountError)} aria-describedby={amountError ? `${id}-amount-error` : undefined}
                className={fieldInput(Boolean(amountError), 'min-w-0 rounded-xl px-3 pl-9 font-semibold tabular-nums')} />
            </div>
            {amountError && <p role="alert" id={`${id}-amount-error`} className={fieldError}>{amountError}</p>}
          </div>
          <div className="recurring-wide">
            <label className={fieldLabel} htmlFor={`${id}-note`}>Notes (optional)</label>
            <textarea id={`${id}-note`} rows={2} maxLength={1000} value={note} onChange={event => setNote(event.target.value)}
              className={fieldTextarea(false, 'min-h-20 rounded-xl px-3')} />
          </div>
        </fieldset>
      </form>
    </ModalFrame>
  )
}
