import { useMemo, useRef, useState } from 'react'
import { CalendarSync, ListChecks, Plus } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router'

import { useAuth } from '@/features/auth'
import {
  LinkPaymentSheet,
  OccurrenceSheet,
  RecordPaymentSheet,
  RecurringDetailsSheet,
  RecurringForm,
  RecurringSkeleton,
  ResumeSheet,
  useRecurringOptions,
  useRecurringSchedules,
} from '@/features/recurring'
import {
  cadenceLabel,
  formatCentavos,
  openObligations,
  reminderLabel,
  scheduleState,
  summarizeRecurring,
  upcomingDays,
  type RecurringChange,
  type RecurringObligation,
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
import { useRecurringActions } from '@/workflows/recurring-payments/useRecurringActions'
import '@/styles/finance.css'
import './recurring.css'

type SummarizedRow = ReturnType<typeof summarizeRecurring>['rows'][number]

type Panel =
  | { kind: 'new', id: string }
  | { kind: 'details', scheduleId: string }
  | { kind: 'resume', scheduleId: string }
  | { kind: 'pay', scheduleId: string, occurrenceId: string, back?: boolean }
  | { kind: 'edit', obligation: RecurringObligation, back?: boolean }
  | { kind: 'one', obligation: RecurringObligation, back?: boolean }
  | { kind: 'link', obligation: RecurringObligation, back?: boolean }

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
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedPayment = searchParams.get('payment')
  const fromNotifications = searchParams.get('from') === 'notifications'
  const schedules = useRecurringSchedules(userId)
  const actions = useRecurringActions(userId)
  const options = useRecurringOptions(userId, Boolean(userId))
  const [panel, setPanel] = useState<Panel | null>(null)
  const opener = useRef<HTMLElement | null>(null)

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

  const groups = useMemo(() => {
    const overdue = summary.rows.filter(row => row.overdueCount > 0)
    const rest = summary.rows.filter(row => row.overdueCount === 0)
    const review = rest.filter(row => scheduleState(row.schedule).needsReview)
    const upcoming = rest.filter(row => row.next && row.schedule.status === 'active')
    const paused = rest.filter(row => row.schedule.status === 'paused')
    const finished = rest.filter(row => !review.includes(row) && !upcoming.includes(row) && !paused.includes(row))
    return [
      { title: 'Overdue', label: 'Overdue schedules', rows: overdue },
      { title: 'Needs review', label: 'Schedules to review', rows: review },
      { title: 'Upcoming', label: 'Upcoming schedules', rows: upcoming },
      { title: 'Paused', label: 'Paused schedules', rows: paused },
      { title: 'Finished', label: 'Finished schedules', rows: finished.reverse() },
    ].filter(group => group.rows.length > 0)
  }, [summary.rows])

  const plannedDebtIds = useMemo(
    () => new Set(schedules.data?.flatMap(({ debtId, status }) =>
      debtId && (status === 'active' || status === 'paused') ? [debtId] : []) ?? []),
    [schedules.data],
  )

  const findSchedule = (id: string) => schedules.data?.find(item => item.id === id)
  const requestedSchedule = requestedPayment
    ? schedules.data?.find(item => item.occurrences.some(({ id }) => id === requestedPayment))
    : undefined
  const activePanel: Panel | null = panel ?? (requestedPayment && hasLoadedData
    ? { kind: 'pay', scheduleId: requestedSchedule?.id ?? '', occurrenceId: requestedPayment }
    : null)

  const resolveSourceName = (schedule: RecurringSchedule) => {
    if (schedule.cardId) return sourceByKey.get(`card:${schedule.cardId}`)
    if (schedule.walletId) return sourceByKey.get(`wallet:${schedule.walletId}`)
    return undefined
  }

  const openPanel = (next: Panel) => {
    if (!activePanel && document.activeElement instanceof HTMLElement) opener.current = document.activeElement
    setPanel(next)
  }

  const closePanel = () => {
    if (activePanel && 'back' in activePanel && activePanel.back) {
      setPanel({
        kind: 'details',
        scheduleId: activePanel.kind === 'pay' ? activePanel.scheduleId : activePanel.obligation.schedule.id,
      })
      return
    }
    setPanel(null)
    if (!requestedPayment) return
    if (fromNotifications) {
      void navigate('/notifications', { replace: true })
      return
    }
    const params = new URLSearchParams(searchParams)
    params.delete('payment')
    params.delete('from')
    setSearchParams(params, { replace: true })
  }

  const finish = (message: string) => {
    closePanel()
    alerts.success(message)
  }

  const confirmChange = async (
    change: RecurringChange, message: string,
    question: { title: string, text: string, confirmButtonText: string, cancelButtonText: string },
  ) => {
    if (!await alerts.confirm(question)) return
    try {
      await actions.change.mutateAsync(change)
      alerts.success(message)
    } catch (error) {
      alerts.error(error instanceof AppError ? error.message : 'Could not update the schedule. Try again.')
    }
  }

  if (unavailable || offlineError) {
    return <div className="wrap-anywhere"><OfflineDataState /></div>
  }

  const overdueValue = formatCentavos(summary.overdue.centavos)
  const upcomingValue = formatCentavos(summary.upcoming.centavos)

  const renderRow = (row: SummarizedRow) => {
    const { schedule, dueDate, amount, next, overdueCount } = row
    const categoryName = schedule.categoryId ? categoryById.get(schedule.categoryId) : undefined
    const sourceName = resolveSourceName(schedule)
    const urgency = next ? getDueUrgency(dueDate, today) : null
    const { label } = scheduleState(schedule)
    const reminderText = schedule.reminderDays === null
      ? 'Reminder off'
      : `Reminder ${reminderLabel(schedule.reminderDays).toLowerCase()}`

    return (
      <li key={schedule.id} className="recurring-row">
        <div className="recurring-row-main">
          <strong className="recurring-row-name" dir="auto">{schedule.name}</strong>
          <div className="recurring-row-meta">
            {schedule.debtId && <span>Debt repayment</span>}
            {categoryName && <span>{categoryName}</span>}
            {sourceName && <span>{sourceName}</span>}
            {next && <span>{reminderText}</span>}
          </div>
          {schedule.debt && schedule.debt.outstandingAmount > 0 && (
            <p className="recurring-row-note">{reportCurrency.format(schedule.debt.outstandingAmount)} left on the debt</p>
          )}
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
          {next && <time dateTime={dueDate}>{formatDate(dueDate)}</time>}
          <div className="recurring-row-badges">
            {label && <span className="recurring-pill" data-tone="quiet">{label}</span>}
            {overdueCount > 0 ? (
              <>
                <span className="recurring-pill" data-tone="overdue">
                  Overdue by {countLabel(Math.abs(urgency?.days ?? 0), 'day', 'days')}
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
            ) : null}
            <span className="recurring-row-cadence">{cadenceLabel(schedule)}</span>
          </div>
        </div>

        <div className="recurring-row-side">
          <strong className="recurring-row-amount">{formatRowAmount(amount)}</strong>
          <div className="recurring-row-actions">
            {next && (
              <button
                type="button"
                className="recurring-secondary"
                aria-label={`Record ${schedule.debtId ? 'repayment' : 'payment'} for ${schedule.name}, due ${formatDate(dueDate)}`}
                onClick={() => openPanel({ kind: 'pay', scheduleId: schedule.id, occurrenceId: next.occurrence.id })}
              >
                Record {schedule.debtId ? 'repayment' : 'payment'}
              </button>
            )}
            <button
              type="button"
              className="recurring-secondary"
              aria-label={`Details for ${schedule.name}`}
              onClick={() => openPanel({ kind: 'details', scheduleId: schedule.id })}
            >
              <ListChecks size={16} aria-hidden="true" />
              <span>Details</span>
            </button>
          </div>
        </div>
      </li>
    )
  }

  const renderPanel = () => {
    if (!activePanel) return null
    const shared = { onClose: closePanel, returnFocusRef: opener }

    if (activePanel.kind === 'new') {
      return (
        <RecurringForm {...shared} draftId={activePanel.id} today={today} options={options} plannedDebtIds={plannedDebtIds}
          onSave={async draft => {
            await actions.create.mutateAsync(draft)
            finish('Schedule saved.')
          }} />
      )
    }

    if (activePanel.kind === 'pay') {
      const { occurrenceId, scheduleId } = activePanel
      const schedule = findSchedule(scheduleId)
      const obligation = schedule && openObligations(schedule).find(item => item.occurrence.id === occurrenceId)
      return (
        <RecordPaymentSheet key={occurrenceId} {...shared} occurrenceId={occurrenceId} schedule={schedule} today={today} options={options}
          closeLabel={!panel && fromNotifications ? 'Back to notifications' : undefined}
          onLink={obligation && (() => openPanel({ kind: 'link', back: activePanel.back, obligation }))}
          onSave={async (payment, plan) => {
            await actions.record.mutateAsync(payment)
            finish(plan.debtId ? 'Repayment recorded. Your debt and balance are updated.' : 'Payment recorded. Your balance is updated.')
          }} />
      )
    }

    if (activePanel.kind === 'link') {
      return (
        <LinkPaymentSheet key={activePanel.obligation.occurrence.id} {...shared} obligation={activePanel.obligation} userId={userId}
          onSave={async link => {
            await actions.link.mutateAsync(link)
            finish('Payment linked. Your balances are unchanged.')
          }} />
      )
    }

    if (activePanel.kind === 'one') {
      const { occurrence, schedule } = activePanel.obligation
      return (
        <OccurrenceSheet {...shared} occurrence={occurrence} schedule={schedule}
          onSave={async edit => {
            await actions.editOne.mutateAsync(edit)
            finish('Payment changed.')
          }} />
      )
    }

    if (activePanel.kind === 'edit') {
      const { occurrence, schedule } = activePanel.obligation
      return (
        <RecurringForm {...shared} draftId={schedule.id} today={today} options={options} edit={{ occurrence, schedule }}
          onSave={async draft => {
            await actions.editFuture.mutateAsync({ draft, version: schedule.version, fromSequence: occurrence.sequence })
            finish('Schedule updated.')
          }} />
      )
    }

    const schedule = findSchedule(activePanel.scheduleId)
    if (!schedule) return null

    if (activePanel.kind === 'resume') {
      return (
        <ResumeSheet {...shared} schedule={schedule} today={today}
          onClose={() => setPanel({ kind: 'details', scheduleId: schedule.id })}
          onSave={async (version, restartDate) => {
            await actions.change.mutateAsync({ action: 'resume', id: schedule.id, version, restartDate })
            setPanel({ kind: 'details', scheduleId: schedule.id })
            alerts.success('Schedule resumed.')
          }} />
      )
    }

    const target = { id: schedule.id, version: schedule.version }
    return (
      <RecurringDetailsSheet key={schedule.id} {...shared} schedule={schedule} today={today} busy={actions.change.isPending}
        categoryName={schedule.categoryId ? categoryById.get(schedule.categoryId) : undefined}
        sourceName={resolveSourceName(schedule)}
        onPay={({ occurrence }) => openPanel({ kind: 'pay', scheduleId: schedule.id, occurrenceId: occurrence.id, back: true })}
        onLink={obligation => openPanel({ kind: 'link', obligation, back: true })}
        onChangeOne={obligation => openPanel({ kind: 'one', obligation, back: true })}
        onChangeFuture={obligation => openPanel({ kind: 'edit', obligation, back: true })}
        onResume={() => openPanel({ kind: 'resume', scheduleId: schedule.id })}
        onSkip={({ occurrence }) => void confirmChange(
          { action: 'skip', id: occurrence.id, version: schedule.version }, 'Payment skipped.', {
            title: 'Skip this payment?',
            text: `The payment due ${formatDate(occurrence.dueDate)} will no longer be due.${schedule.debtId ? ' Your debt balance stays the same.' : ''} You can’t undo a skip.`,
            confirmButtonText: 'Skip payment', cancelButtonText: 'Keep it',
          })}
        onUnlink={payment => void confirmChange({ action: 'unlink', id: payment.id }, 'Payment unlinked.', {
          title: 'Unlink this payment?',
          text: 'The scheduled payment becomes due again. The recorded payment and your balances stay the same.',
          confirmButtonText: 'Unlink', cancelButtonText: 'Keep it',
        })}
        onPause={() => void confirmChange({ action: 'pause', ...target }, 'Schedule paused.', {
          title: 'Pause this schedule?',
          text: 'No new payments will come due while it’s paused. Payments already due stay open.',
          confirmButtonText: 'Pause schedule', cancelButtonText: 'Keep it active',
        })}
        onCancelSchedule={() => void confirmChange({ action: 'cancel', ...target }, 'Schedule cancelled.', {
          title: 'Cancel this schedule?',
          text: `Unpaid payments, including overdue ones, will no longer be due.${schedule.debtId ? ' Your debt balance stays the same.' : ''} Recorded payments stay in Activity. You can’t restart a cancelled schedule.`,
          confirmButtonText: 'Cancel schedule', cancelButtonText: 'Keep schedule',
        })}
      />
    )
  }

  const openNewSchedule = () => openPanel({ kind: 'new', id: crypto.randomUUID() })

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
              <p>Add a bill, subscription or debt repayment to see when it’s due. Planning a payment won’t change your balance.</p>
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
                  Planned payments don’t change your balances, budgets or reports until you record them.
                </p>
              </section>

              <div className="recurring-groups">
                {groups.map(({ label, rows, title }) => (
                  <section key={title} aria-label={label} className="recurring-group">
                    <div className="recurring-group-header">
                      <h2>{title}</h2>
                      <span>{countLabel(rows.length, 'schedule', 'schedules')}</span>
                    </div>
                    <ul className="recurring-list">
                      {rows.map(renderRow)}
                    </ul>
                  </section>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {renderPanel()}
    </div>
  )
}
