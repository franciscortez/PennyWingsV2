import { useMemo, useState } from 'react'
import { CalendarSync, History, Plus } from 'lucide-react'

import { useAuth } from '@/features/auth'
import {
  RecurringForm,
  RecurringHistorySheet,
  RecurringSkeleton,
  useCreateRecurringSchedule,
  useRecurringOptions,
  useRecurringSchedules,
} from '@/features/recurring'
import {
  formatCentavos,
  reminderLabel,
  summarizeRecurring,
  upcomingDays,
  type RecurringDraft,
  type RecurringSchedule,
} from '@/features/recurring/model'
import { useFinancialDate } from '@/shared/hooks/useFinancialDate'
import { useUnavailableOfflineData } from '@/shared/hooks/useUnavailableOfflineData'
import { alerts } from '@/shared/lib/alert'
import { reportCurrency } from '@/shared/lib/currency'
import { formatDate } from '@/shared/lib/date'
import { AppError } from '@/shared/lib/errors'
import { getDueUrgency } from '@/shared/lib/financialDate'
import { FormattedFigure } from '@/shared/ui/FormattedFigure'
import { OfflineDataState } from '@/shared/ui/OfflineDataState'
import '@/styles/finance.css'
import './recurring.css'

type SummarizedRow = ReturnType<typeof summarizeRecurring>['rows'][number]

function formatRowAmount(amount: number) {
  const value = reportCurrency.format(amount)
  return value.includes(',') ? <FormattedFigure value={value} /> : value
}

function countLabel(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`
}

export default function Recurring() {
  const { user } = useAuth()
  const userId = user?.id ?? ''
  const today = useFinancialDate()
  const schedules = useRecurringSchedules(userId)
  const createSchedule = useCreateRecurringSchedule(userId)
  const options = useRecurringOptions(userId, Boolean(userId))
  const [draftId, setDraftId] = useState<string | null>(null)
  const [historyId, setHistoryId] = useState<string | null>(null)

  const hasLoadedData = schedules.data !== undefined
  const unavailable = useUnavailableOfflineData(hasLoadedData)
  const offlineError = !hasLoadedData && schedules.error instanceof AppError && schedules.error.code === 'OFFLINE'

  const categoryById = useMemo(
    () => new Map(options.categories.data?.map(category => [category.id, category.name]) ?? []),
    [options.categories.data],
  )

  const sourceByKey = useMemo(
    () => new Map(
      options.accounts.data?.accounts.map(account => [
        `${account.kind === 'card' ? 'card' : 'wallet'}:${account.id}`,
        account.name,
      ]) ?? [],
    ),
    [options.accounts.data?.accounts],
  )

  const summary = useMemo(
    () => summarizeRecurring(schedules.data ?? [], today),
    [schedules.data, today],
  )

  const overdueRows = useMemo(
    () => summary.rows.filter(row => row.overdueCount > 0),
    [summary.rows],
  )

  const upcomingRows = useMemo(
    () => summary.rows.filter(row => row.overdueCount === 0),
    [summary.rows],
  )

  const historySchedule = useMemo(
    () => schedules.data?.find(item => item.id === historyId) ?? null,
    [historyId, schedules.data],
  )

  const resolveSourceName = (schedule: RecurringSchedule) => {
    if (schedule.cardId) return sourceByKey.get(`card:${schedule.cardId}`)
    if (schedule.walletId) return sourceByKey.get(`wallet:${schedule.walletId}`)
    return undefined
  }

  const openNewSchedule = () => setDraftId(crypto.randomUUID())

  const handleSave = async (draft: RecurringDraft) => {
    await createSchedule.mutateAsync(draft)
    setDraftId(null)
    alerts.success('Schedule saved.')
  }

  if (unavailable || offlineError) {
    return <div className="wrap-anywhere"><OfflineDataState /></div>
  }

  const overdueValue = formatCentavos(summary.overdue.centavos)
  const upcomingValue = formatCentavos(summary.upcoming.centavos)

  const renderRow = (row: SummarizedRow) => {
    const { schedule, dueDate, amount, overdueCount } = row
    const categoryName = categoryById.get(schedule.categoryId)
    const sourceName = resolveSourceName(schedule)
    const urgency = getDueUrgency(dueDate, today)
    const reminderText = schedule.reminderDays === null
      ? 'Reminder off'
      : `Reminder ${reminderLabel(schedule.reminderDays).toLowerCase()}`

    return (
      <li key={schedule.id} className="recurring-row">
        <div className="recurring-row-main">
          <strong className="recurring-row-name" dir="auto">{schedule.name}</strong>
          <div className="recurring-row-meta">
            {categoryName && <span>{categoryName}</span>}
            {sourceName && <span>{sourceName}</span>}
            <span>{reminderText}</span>
          </div>
          {schedule.note && (
            schedule.note.length > 100 ? (
              <details className="recurring-row-details">
                <summary>View note</summary>
                <p dir="auto">{schedule.note}</p>
              </details>
            ) : (
              <p className="recurring-row-note" dir="auto">{schedule.note}</p>
            )
          )}
        </div>

        <div className="recurring-row-due">
          <time dateTime={dueDate}>{formatDate(dueDate)}</time>
          <div className="recurring-row-badges">
            {overdueCount > 0 ? (
              <>
                <span className="recurring-pill" data-tone="overdue">
                  {urgency && urgency.days < 0
                    ? `Overdue by ${countLabel(Math.abs(urgency.days), 'day', 'days')}`
                    : 'Overdue'}
                </span>
                {overdueCount > 1 && (
                  <span className="recurring-pill" data-tone="overdue">
                    {countLabel(overdueCount, 'overdue date', 'overdue dates')}
                  </span>
                )}
              </>
            ) : urgency?.status === 'today' ? (
              <span className="recurring-pill" data-tone="soon">Due today</span>
            ) : urgency?.status === 'upcoming' ? (
              <span className="recurring-pill" data-tone="soon">
                Due in {countLabel(urgency.days, 'day', 'days')}
              </span>
            ) : (
              <span className="recurring-row-cadence">Monthly</span>
            )}
          </div>
        </div>

        <div className="recurring-row-side">
          <strong className="recurring-row-amount">{formatRowAmount(amount)}</strong>
          <button
            type="button"
            className="recurring-secondary"
            aria-label={`History for ${schedule.name}`}
            onClick={() => setHistoryId(schedule.id)}
          >
            <History size={16} aria-hidden="true" />
            <span>History</span>
          </button>
        </div>
      </li>
    )
  }

  return (
    <div
      className="recurring-design"
      onFocus={event => {
        if (event.target.matches(':focus-visible') && !event.target.closest('[role="menu"], dialog')) {
          event.target.scrollIntoView?.({ block: 'nearest', behavior: 'instant' })
        }
      }}
    >
      <header className="recurring-header">
        <h1>Recurring payments</h1>
        <button type="button" className="recurring-primary" onClick={openNewSchedule}>
          <Plus size={18} aria-hidden="true" />
          New schedule
        </button>
      </header>

      {schedules.isPending && !hasLoadedData ? (
        <RecurringSkeleton />
      ) : schedules.isError && !hasLoadedData ? (
        <section role="alert" className="recurring-notice">
          <h2>Recurring payments are unavailable</h2>
          <p>Check your connection and try again.</p>
          <button type="button" className="recurring-primary" onClick={() => void schedules.refetch()}>
            Retry
          </button>
        </section>
      ) : (
        <>
          {schedules.isError && hasLoadedData && (
            <div role="alert" className="recurring-banner">
              <p>Could not refresh payment dates. Showing your last loaded schedules.</p>
              <button type="button" className="recurring-secondary" onClick={() => void schedules.refetch()}>
                Retry
              </button>
            </div>
          )}

          {schedules.data?.length === 0 ? (
            <section className="recurring-notice">
              <CalendarSync size={36} strokeWidth={1.6} aria-hidden="true" />
              <h2>No schedules yet</h2>
              <p>Add a monthly bill or subscription to see when it’s due. Planning a payment won’t change your balance.</p>
              <button type="button" className="recurring-primary" onClick={openNewSchedule}>
                <Plus size={18} aria-hidden="true" />
                Add your first schedule
              </button>
            </section>
          ) : (
            <>
              <section aria-label="Recurring payment totals" className="recurring-overview">
                <div className="recurring-metric">
                  <h2>Overdue</h2>
                  <p className={summary.overdue.centavos >= 100_000_000n ? 'recurring-figure-large' : undefined}>
                    <span className={summary.overdue.count > 0 ? 'recurring-overdue' : undefined}>
                      <FormattedFigure value={overdueValue} />
                    </span>
                  </p>
                  <span className={summary.overdue.count > 0 ? 'recurring-overdue' : undefined}>
                    {countLabel(summary.overdue.count, 'overdue payment', 'overdue payments')}
                  </span>
                </div>

                <div className="recurring-metric">
                  <h2>Upcoming ({upcomingDays} days)</h2>
                  <p className={summary.upcoming.centavos >= 100_000_000n ? 'recurring-figure-large' : undefined}>
                    <FormattedFigure value={upcomingValue} />
                  </p>
                  <span>
                    {countLabel(summary.upcoming.count, 'upcoming payment', 'upcoming payments')}
                  </span>
                </div>

                <p className="recurring-disclaimer">
                  Planned reminders only — balances, expenses, budgets, and reports stay unchanged.
                </p>
              </section>

              <div className="recurring-groups">
                {overdueRows.length > 0 && (
                  <section aria-label="Overdue schedules" className="recurring-group">
                    <div className="recurring-group-header">
                      <h2>Overdue</h2>
                      <span>{countLabel(overdueRows.length, 'schedule', 'schedules')}</span>
                    </div>
                    <ul className="recurring-list">
                      {overdueRows.map(renderRow)}
                    </ul>
                  </section>
                )}

                {upcomingRows.length > 0 && (
                  <section aria-label="Upcoming schedules" className="recurring-group">
                    <div className="recurring-group-header">
                      <h2>Upcoming</h2>
                      <span>{countLabel(upcomingRows.length, 'schedule', 'schedules')}</span>
                    </div>
                    <ul className="recurring-list">
                      {upcomingRows.map(renderRow)}
                    </ul>
                  </section>
                )}
              </div>
            </>
          )}
        </>
      )}

      {draftId && (
        <RecurringForm
          draftId={draftId}
          today={today}
          options={options}
          onClose={() => setDraftId(null)}
          onSave={handleSave}
        />
      )}

      {historySchedule && (
        <RecurringHistorySheet
          schedule={historySchedule}
          today={today}
          categoryName={categoryById.get(historySchedule.categoryId)}
          sourceName={resolveSourceName(historySchedule)}
          onClose={() => setHistoryId(null)}
        />
      )}
    </div>
  )
}
