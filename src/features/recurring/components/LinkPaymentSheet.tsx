import { useId, useState, type RefObject } from 'react'

import { reportCurrency } from '@/shared/lib/currency'
import { formatDate } from '@/shared/lib/date'
import { AppButton, ModalFrame, fieldError, fieldHint } from '@/shared/ui'
import { appModalPanel } from '@/shared/ui/appDesignStyles'
import { usePaymentCandidates } from '@/features/recurring/hooks/usePaymentCandidates'
import { useSheetSubmit } from '@/features/recurring/hooks/useSheetSubmit'
import type { RecurringObligation } from '@/features/recurring/model'
import { DueDate, Money } from './recurringFormat'
import './recurringSheet.css'

type LinkPaymentSheetProps = {
  obligation: RecurringObligation
  userId: string
  returnFocusRef?: RefObject<HTMLElement | null>
  onClose: () => void
  onSave: (link: { requestId: string, occurrenceId: string, ledgerId: string }) => Promise<void>
}

export function LinkPaymentSheet({ obligation, onClose, onSave, returnFocusRef, userId }: LinkPaymentSheetProps) {
  const name = useId()
  const [{ occurrence, remaining, schedule }] = useState(obligation)
  const isDebt = Boolean(schedule.debtId)
  const candidates = usePaymentCandidates(userId, occurrence.id)
  const [choice, setChoice] = useState<{ ledgerId: string, requestId: string } | null>(null)
  const { error, ready, saving, submit } = useSheetSubmit('Could not link this payment. Try again.')
  const selected = candidates.data?.find(item => item.ledgerId === choice?.ledgerId)
  const applied = selected && (isDebt ? Math.min(selected.availableAmount, remaining) : selected.amount)
  const noun = isDebt ? 'repayment' : 'expense'

  return (
    <ModalFrame
      mobilePresentation="sheet"
      title={`Link an existing ${noun}`}
      description="Nothing new is charged. Your balances stay the same."
      closeLabel="Close linking"
      closeDisabled={saving}
      onClose={onClose}
      returnFocusRef={returnFocusRef}
      panelClassName={`${appModalPanel} recurring-sheet max-w-xl`}
      actions={(
        <>
          {error && <p className={`mb-2 ${fieldError}`} role="alert">{error}</p>}
          <div className="recurring-actions">
            <AppButton type="button" variant="secondary" disabled={saving} onClick={onClose}>Cancel</AppButton>
            <AppButton type="submit" form={`${name}-form`} disabled={!ready || !selected}>{saving ? 'Linking…' : `Link ${noun}`}</AppButton>
          </div>
        </>
      )}
    >
      <form id={`${name}-form`} className="recurring-history" onSubmit={event => {
        event.preventDefault()
        if (!choice || !selected) return
        void submit(() => onSave({ ...choice, occurrenceId: occurrence.id }))
      }}>
        <div className="recurring-payment-summary">
          <strong dir="auto">{schedule.name}</strong>
          <p>Due <DueDate date={occurrence.dueDate} /> · <Money amount={remaining} /></p>
        </div>
        {candidates.isPending ? <p role="status">Looking for recorded payments…</p>
          : candidates.isError ? (
            <p role="alert" className={fieldError}>
              Could not load recorded payments. <button type="button" className="recurring-link" onClick={() => void candidates.refetch()}>Retry</button>
            </p>
          ) : candidates.data.length === 0 ? (
            <p className="recurring-history-empty">No unlinked {noun}s found near this due date. Record the payment instead.</p>
          ) : (
            <fieldset className="recurring-candidates" disabled={saving}>
              <legend className={fieldHint}>Choose the {noun} that paid for this. Check the amount and date first.</legend>
              {candidates.data.map(item => {
                const matches = [
                  !isDebt && item.matchesName && 'name',
                  item.availableAmount === remaining && 'amount',
                  item.matchesCategory && 'category',
                  item.matchesSource && 'source',
                ].filter(Boolean)
                return (
                  <label key={item.ledgerId}>
                    <input type="radio" name={name} checked={choice?.ledgerId === item.ledgerId}
                      onChange={() => setChoice({ ledgerId: item.ledgerId, requestId: crypto.randomUUID() })} />
                    <span>
                      <strong dir="auto">{item.description}</strong>
                      <span>{[formatDate(item.paymentDate), item.sourceName, item.categoryName].filter(Boolean).join(' · ')}</span>
                      {item.availableAmount !== item.amount && <span>{reportCurrency.format(item.availableAmount)} not linked yet</span>}
                      {matches.length > 0 && <span>Same {matches.join(', ')}</span>}
                    </span>
                    <strong><Money amount={item.amount} /></strong>
                  </label>
                )
              })}
            </fieldset>
          )}
        <div aria-live="polite">
          {selected && applied !== undefined && (
            <p className={fieldHint}>
              {isDebt && applied < remaining
                ? `${reportCurrency.format(applied)} will count toward this installment. ${reportCurrency.format(Math.round((remaining - applied) * 100) / 100)} will still be due.`
                : `This will mark the ${formatDate(occurrence.dueDate)} payment as paid${!isDebt && selected.amount !== remaining ? `, even though ${reportCurrency.format(selected.amount)} differs from the planned ${reportCurrency.format(remaining)}` : ''}.`}
            </p>
          )}
        </div>
      </form>
    </ModalFrame>
  )
}
