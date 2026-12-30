import { useState, type ReactNode, type RefObject } from 'react'

import { useConnectionFeedback } from '@/shared/hooks/useConnectionFeedback'
import { AppButton, ModalFrame } from '@/shared/ui'
import { appModalPanel } from '@/shared/ui/appDesignStyles'
import {
  cadenceLabel,
  openObligations,
  reminderLabel,
  scheduleState,
  type RecurringObligation,
  type RecurringPayment,
  type RecurringSchedule,
} from '@/features/recurring/model'
import { DueBadge, DueDate, Money } from './recurringFormat'
import './recurringSheet.css'

const pageSize = 50

type RecurringDetailsSheetProps = {
  schedule: RecurringSchedule
  today: string
  busy: boolean
  categoryName?: string
  sourceName?: string
  returnFocusRef?: RefObject<HTMLElement | null>
  onClose: () => void
  onPay: (obligation: RecurringObligation) => void
  onLink: (obligation: RecurringObligation) => void
  onChangeOne: (obligation: RecurringObligation) => void
  onChangeFuture: (obligation: RecurringObligation) => void
  onSkip: (obligation: RecurringObligation) => void
  onUnlink: (payment: RecurringPayment) => void
  onPause: () => void
  onResume: () => void
  onCancelSchedule: () => void
}

function PagedList<T extends { key: string }>({ items, label, render }: {
  items: T[]
  label: string
  render: (item: T) => ReactNode
}) {
  const [visible, setVisible] = useState(pageSize)
  const left = items.length - visible
  return (
    <>
      <ol className="recurring-history-list" aria-label={label}>
        {items.slice(0, visible).map(item => <li key={item.key}>{render(item)}</li>)}
      </ol>
      {left > 0 && (
        <button type="button" className="recurring-link" onClick={() => setVisible(visible + pageSize)}>
          Show {Math.min(left, pageSize)} more ({left} left)
        </button>
      )}
    </>
  )
}

export function RecurringDetailsSheet({
  busy, categoryName, onCancelSchedule, onChangeFuture, onChangeOne, onClose, onLink, onPause, onPay, onResume,
  onSkip, onUnlink, returnFocusRef, schedule, sourceName, today,
}: RecurringDetailsSheetProps) {
  const feedback = useConnectionFeedback()
  const locked = busy || feedback?.state === 'offline' || Boolean(feedback?.uncertain)
  const obligations = openObligations(schedule).map(item => ({ ...item, key: item.occurrence.id }))
  const overdue = obligations.filter(item => item.occurrence.dueDate < today)
  const upcoming = obligations.filter(item => item.occurrence.dueDate >= today)
  const skipped = schedule.occurrences.filter(item => item.status === 'skipped')
    .sort((a, b) => b.dueDate.localeCompare(a.dueDate)).map(item => ({ ...item, key: item.id }))
  const occurrences = new Map(schedule.occurrences.map(item => [item.id, item]))
  const payments = schedule.payments.map(item => ({ ...item, key: item.id }))
  const paidCount = schedule.occurrences.filter(item => item.status === 'paid').length
  const { label, needsReview } = scheduleState(schedule)
  const live = schedule.status === 'active' || schedule.status === 'paused'

  const renderOpen = (item: RecurringObligation) => {
    const { occurrence, remaining } = item
    const partial = occurrence.paidAmount > 0
    return (
      <>
        <div className="recurring-history-date">
          <span className="recurring-history-seq">#{occurrence.sequence}</span>
          <DueDate date={occurrence.dueDate} />
          <DueBadge date={occurrence.dueDate} today={today} />
          {occurrence.isOverridden && <span className="recurring-history-seq">Changed</span>}
        </div>
        <strong className="recurring-history-amount"><Money amount={remaining} /></strong>
        {partial && (
          <p className="recurring-history-detail">
            <Money amount={occurrence.paidAmount} /> of <Money amount={occurrence.amount} /> paid
          </p>
        )}
        {occurrence.note && occurrence.note !== schedule.note && <p className="recurring-history-detail" dir="auto">{occurrence.note}</p>}
        <div className="recurring-item-actions">
          <button type="button" className="recurring-item-primary" onClick={() => onPay(item)}>
            {schedule.debtId ? 'Record repayment' : 'Record payment'}
          </button>
          <details>
            <summary>More options</summary>
            <div>
              <button type="button" onClick={() => onLink(item)}>Link an existing {schedule.debtId ? 'repayment' : 'expense'}</button>
              <button type="button" onClick={() => onChangeOne(item)}>Change only this payment</button>
              {schedule.status === 'active' && !partial && (
                <button type="button" onClick={() => onChangeFuture(item)}>Change this and future payments</button>
              )}
              <button type="button" disabled={locked} onClick={() => onSkip(item)}>Skip this payment</button>
            </div>
          </details>
        </div>
      </>
    )
  }

  return (
    <ModalFrame
      mobilePresentation="sheet"
      title={schedule.name}
      description={schedule.debtId ? 'Debt repayment plan' : 'Planned expense'}
      closeLabel={`Close ${schedule.name} details`}
      onClose={onClose}
      returnFocusRef={returnFocusRef}
      panelClassName={`${appModalPanel} recurring-sheet max-w-xl`}
      actions={(
        <div className="recurring-actions">
          <AppButton type="button" variant="secondary" onClick={onClose}>Close</AppButton>
        </div>
      )}
    >
      <div className="recurring-history">
        {schedule.name.length > 48 && <p className="recurring-history-full-name" dir="auto">{schedule.name}</p>}
        {label && (
          <p className="recurring-history-note">
            <strong>{label}.</strong>{' '}
            {needsReview ? 'Every planned payment is done, but the debt still has a balance. Create a new plan or pay the rest from Debts.'
              : schedule.status === 'paused' && schedule.pausedOn ? <>Paused since <DueDate date={schedule.pausedOn} />. Payments already due stay open.</>
                : schedule.status === 'cancelled' ? 'No more payments are due. Recorded payments stay in Activity.'
                  : schedule.status === 'completed' ? 'Every planned payment is done.'
                    : 'Nothing is due while the debt has no open balance.'}
          </p>
        )}
        <dl className="recurring-history-meta">
          <div><dt>Planned amount</dt><dd><Money amount={schedule.amount} /></dd></div>
          <div><dt>Repeats</dt><dd>{cadenceLabel(schedule)}</dd></div>
          {schedule.debt && (
            <div><dt>Debt left</dt><dd><Money amount={schedule.debt.outstandingAmount} /></dd></div>
          )}
          {schedule.installmentCount !== null && (
            <div><dt>Payments done</dt><dd>{paidCount} of {schedule.installmentCount}</dd></div>
          )}
          <div><dt>First due date</dt><dd><DueDate date={schedule.startDate} /></dd></div>
          {schedule.endDate && <div><dt>Ends</dt><dd><DueDate date={schedule.endDate} /></dd></div>}
          {schedule.debt && <div><dt>Debt</dt><dd dir="auto">{schedule.debt.providerName}</dd></div>}
          {categoryName && <div><dt>Expense category</dt><dd>{categoryName}</dd></div>}
          {sourceName && <div><dt>Payment source</dt><dd>{sourceName}</dd></div>}
          <div><dt>Reminder</dt><dd>{reminderLabel(schedule.reminderDays)}</dd></div>
        </dl>

        {schedule.note && <p className="recurring-history-note" dir="auto">{schedule.note}</p>}

        {overdue.length > 0 && (
          <section className="recurring-history-group" aria-label="Overdue dates">
            <h3>Overdue dates ({overdue.length})</h3>
            <PagedList items={overdue} label="Overdue dates" render={renderOpen} />
          </section>
        )}

        {(live || upcoming.length > 0) && (
          <section className="recurring-history-group" aria-label="Upcoming dates">
            <h3>Upcoming dates ({upcoming.length})</h3>
            {upcoming.length > 0
              ? <PagedList items={upcoming} label="Upcoming dates" render={renderOpen} />
              : <p className="recurring-history-empty">{schedule.status === 'paused' ? 'No new payments while paused.' : 'No upcoming payments.'}</p>}
          </section>
        )}

        <section className="recurring-history-group" aria-label="Payment history">
          <h3>Payment history{payments.length > 0 && ` (${payments.length})`}</h3>
          {payments.length > 0 ? (
            <PagedList items={payments} label="Recorded payments" render={payment => {
              const occurrence = occurrences.get(payment.occurrenceId)
              const reversed = payment.status !== 'completed'
              return (
                <>
                  <div className="recurring-history-date">
                    <DueDate date={payment.paymentDate} />
                    {reversed && <span className="recurring-history-badge" data-tone="overdue">{payment.status === 'reversed' ? 'Reversed' : 'Unlinked'}</span>}
                    {!reversed && payment.origin === 'linked' && <span className="recurring-history-seq">Linked</span>}
                  </div>
                  <strong className="recurring-history-amount" data-reversed={reversed}><Money amount={payment.appliedAmount} /></strong>
                  <p className="recurring-history-detail">
                    {occurrence && <>For #{occurrence.sequence}, due <DueDate date={occurrence.dueDate} /></>}
                    {payment.sourceName && <> · {payment.sourceName}</>}
                    {payment.amount !== payment.appliedAmount && <> · from a <Money amount={payment.amount} /> repayment</>}
                    {payment.originalAmount !== payment.amount && <> · first recorded as <Money amount={payment.originalAmount} /></>}
                  </p>
                  {payment.note && <p className="recurring-history-detail" dir="auto">{payment.note}</p>}
                  {!reversed && (payment.origin === 'linked' ? (
                    <button type="button" className="recurring-link" disabled={locked} onClick={() => onUnlink(payment)}>Unlink</button>
                  ) : (
                    <p className="recurring-history-detail">
                      {payment.debtPaymentId ? 'To undo this, reverse the repayment in Debts.' : 'To undo this, delete the expense in Activity.'}
                    </p>
                  ))}
                </>
              )
            }} />
          ) : (
            <p className="recurring-history-empty">No payments recorded yet. Balances change only when you record one.</p>
          )}
        </section>

        {skipped.length > 0 && (
          <section className="recurring-history-group" aria-label="Skipped dates">
            <h3>Skipped dates ({skipped.length})</h3>
            <PagedList items={skipped} label="Skipped dates" render={item => (
              <div className="recurring-history-date">
                <span className="recurring-history-seq">#{item.sequence}</span>
                <DueDate date={item.dueDate} />
                <span className="recurring-history-seq">{item.skipReason === 'paused' ? 'During pause' : 'Skipped'}</span>
              </div>
            )} />
          </section>
        )}

        {live && (
          <section className="recurring-history-group" aria-label="Manage schedule">
            <h3>Manage schedule</h3>
            <div className="recurring-actions">
              {schedule.status === 'active'
                ? <AppButton type="button" variant="secondary" disabled={locked} onClick={onPause}>Pause schedule</AppButton>
                : <AppButton type="button" variant="secondary" disabled={locked} onClick={onResume}>Resume schedule</AppButton>}
              <AppButton type="button" variant="danger" disabled={locked} onClick={onCancelSchedule}>Cancel schedule</AppButton>
            </div>
          </section>
        )}
      </div>
    </ModalFrame>
  )
}
