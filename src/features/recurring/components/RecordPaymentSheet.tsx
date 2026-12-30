import { useId, useState, type FormEvent, type RefObject } from 'react'

import { reportCurrency } from '@/shared/lib/currency'
import { AppButton, ModalFrame, fieldError, fieldHint, fieldInput, fieldLabel, fieldTextarea } from '@/shared/ui'
import { appModalPanel } from '@/shared/ui/appDesignStyles'
import { MoneyInput } from '@/shared/ui/MoneyInput'
import { usePaymentSource } from '@/features/recurring/hooks/usePaymentSource'
import type { RecurringOptions } from '@/features/recurring/hooks/useRecurringOptions'
import { useSheetSubmit } from '@/features/recurring/hooks/useSheetSubmit'
import {
  moneyField,
  openObligations,
  type RecurringPaymentRequest,
  type RecurringSchedule,
} from '@/features/recurring/model'
import { DueBadge, DueDate, Money } from './recurringFormat'
import { SourceField } from './SourceField'
import './recurringSheet.css'

type RecordPaymentSheetProps = {
  occurrenceId: string
  schedule?: RecurringSchedule
  today: string
  options: RecurringOptions
  closeLabel?: string
  returnFocusRef?: RefObject<HTMLElement | null>
  onClose: () => void
  onLink?: () => void
  onSave: (payment: RecurringPaymentRequest, schedule: RecurringSchedule) => Promise<void>
}

export function RecordPaymentSheet(props: RecordPaymentSheetProps) {
  const { closeLabel = 'Close', occurrenceId, onClose, returnFocusRef, schedule } = props
  const occurrence = schedule?.occurrences.find(item => item.id === occurrenceId)
  const obligation = schedule && openObligations(schedule).find(item => item.occurrence.id === occurrenceId)
  const [initial] = useState(obligation)
  const [submitting, setSubmitting] = useState(false)
  const current = obligation ?? (submitting ? initial : undefined)

  if (current) {
    return <PaymentForm {...props} obligation={current} onSubmitting={setSubmitting} />
  }

  const paid = occurrence?.status === 'paid'
  const reason = paid ? 'This payment is already recorded. Nothing else will be charged.'
    : occurrence?.status === 'skipped' ? 'This payment was skipped, so nothing is due.'
      : schedule?.status === 'cancelled' ? 'This schedule was cancelled, so this payment is no longer due.'
        : schedule?.status === 'paused' ? 'This schedule is paused, so this payment isn’t due yet.'
          : occurrence && schedule?.debtId ? 'Nothing is left to pay on this debt.'
            : 'This payment was changed or removed.'

  return (
    <ModalFrame
      mobilePresentation="sheet"
      title={paid ? 'Already paid' : 'Payment unavailable'}
      closeLabel="Close payment"
      onClose={onClose}
      returnFocusRef={returnFocusRef}
      panelClassName={`${appModalPanel} recurring-sheet max-w-xl`}
      actions={<div className="recurring-actions"><AppButton type="button" onClick={onClose}>{closeLabel}</AppButton></div>}
    >
      <div className="recurring-history">
        <p role="status">{reason}</p>
        {schedule && occurrence && (
          <p className={fieldHint}>{schedule.name} · <DueDate date={occurrence.dueDate} /></p>
        )}
      </div>
    </ModalFrame>
  )
}

function PaymentForm({
  closeLabel, obligation, onClose, onLink, onSave, onSubmitting, options, returnFocusRef, today,
}: RecordPaymentSheetProps & {
  obligation: NonNullable<ReturnType<typeof openObligations>[number]>
  onSubmitting: (submitting: boolean) => void
}) {
  const id = useId()
  const { occurrence, remaining, schedule } = obligation
  const isDebt = Boolean(schedule.debtId)
  const [requestId] = useState(() => crypto.randomUUID())
  const [amount, setAmount] = useState(String(remaining))
  const [paymentDate, setPaymentDate] = useState(today)
  const [categoryId, setCategoryId] = useState(schedule.categoryId ?? '')
  const [note, setNote] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [attempted, setAttempted] = useState(false)
  const source = usePaymentSource(options, schedule)
  const { error, ready, saving, submit } = useSheetSubmit('Could not record the payment. Try again.')

  const parsed = moneyField.safeParse(amount)
  const value = parsed.success ? parsed.data : undefined
  const category = options.categories.data?.find(item => item.id === categoryId)
  const amountError = !parsed.success ? parsed.error.issues[0].message
    : isDebt && parsed.data > remaining ? `Only ${reportCurrency.format(remaining)} is left on this installment. Pay extra from Debts.` : null
  const dateError = !paymentDate ? 'Enter a payment date.' : paymentDate > today ? 'Choose today or an earlier date.' : null
  const categoryError = !isDebt && !category ? 'Choose an available expense category.' : null
  const shortfall = source.selected && value !== undefined && source.selected.balance < value
    ? `Not enough in this account. Available: ${reportCurrency.format(source.selected.balance)}.` : null
  const sourceError = shortfall ?? (attempted && !source.selected && !source.unavailable ? 'Choose a payment source.' : undefined)

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    setAttempted(true)
    const invalid = amountError ? 'amount' : dateError ? 'date' : categoryError ? 'category' : null
    if (invalid) {
      document.getElementById(`${id}-${invalid}`)?.focus()
      return
    }
    if (value === undefined || !source.selected || shortfall) return
    void submit(async () => {
      onSubmitting(true)
      try {
        await onSave({
          requestId, occurrenceId: occurrence.id, amount: value, paymentDate,
          categoryId: isDebt ? null : categoryId, ...source.ids, note: note.trim() || null,
        }, schedule)
      } finally {
        onSubmitting(false)
      }
    })
  }

  return (
    <ModalFrame
      mobilePresentation="sheet"
      title={isDebt ? 'Record repayment' : 'Record payment'}
      closeLabel="Close payment"
      closeDisabled={saving}
      onClose={onClose}
      returnFocusRef={returnFocusRef}
      overlayClassName={pickerOpen ? 'invisible' : undefined}
      panelClassName={`${appModalPanel} recurring-sheet max-w-xl`}
      actions={(
        <>
          {error && <p className={`mb-2 ${fieldError}`} role="alert">{error}</p>}
          <div className="recurring-actions">
            <AppButton type="button" variant="secondary" disabled={saving} onClick={onClose}>{closeLabel ?? 'Cancel'}</AppButton>
            <AppButton type="submit" form={id} disabled={!ready}>
              {saving ? 'Recording…' : value ? `Record ${reportCurrency.format(value)}` : 'Record payment'}
            </AppButton>
          </div>
        </>
      )}
    >
      <form id={id} noValidate method="post" onSubmit={handleSubmit} aria-label="Record payment">
        <fieldset className="recurring-fields" disabled={saving}>
          <div className="recurring-payment-summary recurring-wide">
            <strong dir="auto">{schedule.name}</strong>
            <p>Due <DueDate date={occurrence.dueDate} /> <DueBadge date={occurrence.dueDate} today={today} /></p>
            {isDebt && schedule.debt && (
              <dl>
                <div><dt>Installment left</dt><dd><Money amount={remaining} /></dd></div>
                <div><dt>Debt left</dt><dd><Money amount={schedule.debt.outstandingAmount} /></dd></div>
              </dl>
            )}
          </div>
          <div>
            <label className={fieldLabel} htmlFor={`${id}-amount`}>Amount paid (PHP)</label>
            <div className="relative">
              <span aria-hidden="true" className="recurring-peso">₱</span>
              <MoneyInput id={`${id}-amount`} value={amount} onValueChange={setAmount} required autoComplete="off"
                aria-invalid={Boolean(amountError)} aria-describedby={amountError ? `${id}-amount-error` : undefined}
                className={fieldInput(Boolean(amountError), 'min-w-0 rounded-xl px-3 pl-9 font-semibold tabular-nums')} />
            </div>
            {amountError && <p role="alert" id={`${id}-amount-error`} className={fieldError}>{amountError}</p>}
          </div>
          <div>
            <label className={fieldLabel} htmlFor={`${id}-date`}>Date paid</label>
            <input id={`${id}-date`} type="date" value={paymentDate} max={today} min="1900-01-01" required
              onChange={event => setPaymentDate(event.target.value)}
              aria-invalid={Boolean(dateError)} aria-describedby={dateError ? `${id}-date-error` : undefined}
              className={fieldInput(Boolean(dateError), 'min-w-0 rounded-xl px-3')} />
            {dateError && <p role="alert" id={`${id}-date-error`} className={fieldError}>{dateError}</p>}
          </div>
          {!isDebt && (
            <div className="recurring-wide">
              <label className={fieldLabel} htmlFor={`${id}-category`}>Expense category</label>
              <select id={`${id}-category`} value={category ? categoryId : ''} onChange={event => setCategoryId(event.target.value)}
                aria-invalid={attempted && Boolean(categoryError)}
                aria-describedby={attempted && categoryError ? `${id}-category-error` : undefined}
                className={fieldInput(attempted && Boolean(categoryError), 'min-w-0 rounded-xl px-3')}>
                <option value="">{options.categories.isPending ? 'Loading categories…' : 'Choose a category'}</option>
                {options.categories.data?.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
              {attempted && categoryError && <p role="alert" id={`${id}-category-error`} className={fieldError}>{categoryError}</p>}
              {options.categories.isError && (
                <p role="alert" className={fieldError}>
                  Could not load categories. <button type="button" className="recurring-link" onClick={() => void options.categories.refetch()}>Retry</button>
                </p>
              )}
            </div>
          )}
          <SourceField error={sourceError} options={options} requiredAmount={value} source={source} onOpenChange={setPickerOpen} />
          <div className="recurring-wide">
            <label className={fieldLabel} htmlFor={`${id}-note`}>Note or reference (optional)</label>
            <textarea id={`${id}-note`} rows={2} maxLength={300} value={note} onChange={event => setNote(event.target.value)}
              className={fieldTextarea(false, 'min-h-20 rounded-xl px-3')} />
          </div>
          <p className={`recurring-wide ${fieldHint}`}>
            {isDebt
              ? 'This lowers the debt and your account balance, and adds one repayment to Activity.'
              : 'This lowers your account balance and adds one expense to Activity.'}
            {onLink && <> Already recorded it? <button type="button" className="recurring-link" onClick={onLink}>Link the existing {isDebt ? 'repayment' : 'expense'}</button></>}
          </p>
        </fieldset>
      </form>
    </ModalFrame>
  )
}
