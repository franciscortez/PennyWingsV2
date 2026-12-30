import { reportCurrency } from '@/shared/lib/currency'
import { formatDate } from '@/shared/lib/date'
import { getDueUrgency } from '@/shared/lib/financialDate'
import { AppButton, ModalFrame } from '@/shared/ui'
import { appModalPanel } from '@/shared/ui/appDesignStyles'
import { FormattedFigure } from '@/shared/ui/FormattedFigure'
import { reminderLabel, type RecurringSchedule } from '@/features/recurring/model'
import './recurringSheet.css'

type RecurringHistorySheetProps = {
  schedule: RecurringSchedule
  today: string
  categoryName?: string
  sourceName?: string
  onClose: () => void
}

function formatMoney(amount: number) {
  const value = reportCurrency.format(amount)
  return value.includes(',') ? <FormattedFigure value={value} /> : value
}

export function RecurringHistorySheet({
  schedule,
  today,
  categoryName,
  sourceName,
  onClose,
}: RecurringHistorySheetProps) {
  const sorted = [...schedule.occurrences].sort(
    (a, b) => a.dueDate.localeCompare(b.dueDate) || a.sequence - b.sequence,
  )
  const overdue = sorted.filter(item => getDueUrgency(item.dueDate, today)?.status === 'overdue')
  const upcoming = sorted.filter(item => getDueUrgency(item.dueDate, today)?.status !== 'overdue')

  return (
    <ModalFrame
      mobilePresentation="sheet"
      title={schedule.name}
      description="Monthly schedule dates and payment history"
      closeLabel={`Close ${schedule.name} history`}
      onClose={onClose}
      panelClassName={`${appModalPanel} recurring-sheet max-w-xl`}
      actions={(
        <div className="recurring-actions">
          <AppButton type="button" variant="secondary" onClick={onClose}>Close</AppButton>
        </div>
      )}
    >
      <div className="recurring-history">
        {schedule.name.length > 48 && (
          <p className="recurring-history-full-name" dir="auto">{schedule.name}</p>
        )}
        <dl className="recurring-history-meta">
          <div>
            <dt>Monthly amount</dt>
            <dd>{formatMoney(schedule.amount)}</dd>
          </div>
          <div>
            <dt>First due date</dt>
            <dd><time dateTime={schedule.startDate}>{formatDate(schedule.startDate)}</time></dd>
          </div>
          {categoryName && (
            <div>
              <dt>Expense category</dt>
              <dd>{categoryName}</dd>
            </div>
          )}
          {sourceName && (
            <div>
              <dt>Payment source</dt>
              <dd>{sourceName}</dd>
            </div>
          )}
          <div>
            <dt>Reminder</dt>
            <dd>{reminderLabel(schedule.reminderDays)}</dd>
          </div>
        </dl>

        {schedule.note && <p className="recurring-history-note" dir="auto">{schedule.note}</p>}

        {overdue.length > 0 && (
          <section className="recurring-history-group" aria-label="Overdue dates">
            <h3>Overdue dates ({overdue.length})</h3>
            <ol className="recurring-history-list">
              {overdue.map(item => {
                const urgency = getDueUrgency(item.dueDate, today)
                const days = Math.abs(urgency?.days ?? 0)
                return (
                  <li key={item.id}>
                    <div className="recurring-history-date">
                      <span className="recurring-history-seq">#{item.sequence}</span>
                      <time dateTime={item.dueDate}>{formatDate(item.dueDate)}</time>
                      <span className="recurring-history-badge" data-tone="overdue">
                        {days === 1 ? '1 day overdue' : `${days} days overdue`}
                      </span>
                    </div>
                    <strong className="recurring-history-amount">{formatMoney(item.amount)}</strong>
                  </li>
                )
              })}
            </ol>
          </section>
        )}

        <section className="recurring-history-group" aria-label="Upcoming dates">
          <h3>Upcoming dates ({upcoming.length})</h3>
          {upcoming.length > 0 ? (
            <ol className="recurring-history-list">
              {upcoming.map(item => {
                const urgency = getDueUrgency(item.dueDate, today)
                return (
                  <li key={item.id}>
                    <div className="recurring-history-date">
                      <span className="recurring-history-seq">#{item.sequence}</span>
                      <time dateTime={item.dueDate}>{formatDate(item.dueDate)}</time>
                      {urgency?.status === 'today' && (
                        <span className="recurring-history-badge" data-tone="soon">Due today</span>
                      )}
                      {urgency?.status === 'upcoming' && (
                        <span className="recurring-history-badge" data-tone="soon">
                          {urgency.days === 1 ? 'Due in 1 day' : `Due in ${urgency.days} days`}
                        </span>
                      )}
                    </div>
                    <strong className="recurring-history-amount">{formatMoney(item.amount)}</strong>
                  </li>
                )
              })}
            </ol>
          ) : (
            <p className="recurring-history-empty">No upcoming dates generated yet.</p>
          )}
        </section>

        <section className="recurring-history-group" aria-label="Payment history">
          <h3>Payment history</h3>
          <p className="recurring-history-empty">
            No payments recorded yet. Planning a schedule does not change account balances or reports.
          </p>
        </section>
      </div>
    </ModalFrame>
  )
}
