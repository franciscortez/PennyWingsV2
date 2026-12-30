import '@/styles/finance.css'
import './notifications.css'
import { useLayoutEffect, useRef, useState } from 'react'
import { BellRing, CheckCheck } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'

import { useAccountsQuery } from '@/features/accounts'
import { useAuth } from '@/features/auth'
import { sourceShortfall } from '@/features/recurring/model'
import { useResumeRefetch } from '@/shared/hooks/useResumeRefetch'
import type { ReminderAction } from '@/features/notifications/model'
import { paymentPath } from '@/shared/config/payments'
import { useConnectionFeedback } from '@/shared/hooks/useConnectionFeedback'
import { useUnavailableOfflineData } from '@/shared/hooks/useUnavailableOfflineData'
import { alerts } from '@/shared/lib/alert'
import { reportCurrency } from '@/shared/lib/currency'
import { formatDate } from '@/shared/lib/date'
import { OfflineDataState } from '@/shared/ui/OfflineDataState'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import {
  reminderPath,
  snoozeOptions,
  type Reminder,
  type ReminderEntry,
  type ReminderUrgency,
  type ReminderView,
} from '@/workflows/notifications/reminders'
import { useNotifications } from '@/workflows/notifications/useNotifications'

const pageSize = 50
const sections: Array<{ urgency: ReminderUrgency, title: string }> = [
  { urgency: 'overdue', title: 'Overdue' },
  { urgency: 'today', title: 'Due today' },
  { urgency: 'upcoming', title: 'Upcoming' },
]
const actionLabels: Record<Reminder['type'], string> = {
  expense: 'Record payment', repayment: 'Record repayment', debt: 'Repay debt',
}
const emptyMessages: Record<ReminderView, { title: string, text: string }> = {
  all: { title: 'You’re all caught up', text: 'Reminders for bills and debts appear here when a payment is close, due or overdue.' },
  unread: { title: 'No unread notifications', text: 'Everything here has been read. Payments still due are under All.' },
  archived: { title: 'Nothing archived', text: 'Notifications you dismiss or snooze are kept here while the payment is still due.' },
}

function dueText({ days, dueDate, urgency }: Reminder) {
  const count = Math.abs(days)
  const unit = count === 1 ? 'day' : 'days'
  if (urgency === 'today') return 'Due today'
  return `${urgency === 'overdue' ? `Overdue by ${count} ${unit}` : `Due in ${count} ${unit}`} · ${formatDate(dueDate)}`
}

function snoozeText(entry: ReminderEntry) {
  const until = entry.reminders.find(item => item.snoozedUntil && !item.dismissed)?.snoozedUntil
  return until ? `Snoozed until ${formatDate(until)}` : 'Dismissed'
}

export default function Notifications() {
  const { user } = useAuth()
  const { error, ready, refreshing, retry, today, update, views, schedules } = useNotifications(user?.id ?? '')
  const sources = new Map(schedules?.filter(plan => plan.walletId || plan.cardId).map(plan => [
    plan.id, plan.cardId ? 'card:' + plan.cardId : 'wallet:' + plan.walletId,
  ]))
  const accounts = useAccountsQuery(user?.id, sources.size > 0)
  useResumeRefetch(accounts.refetch, Boolean(user && sources.size))
  const balances = new Map(accounts.data?.accounts.filter(account =>
    account.userId === user?.id && account.accessRole === 'owner' && account.isActive &&
    account.status === 'active' && !account.isHidden && account.kind !== 'lent',
  ).map(account => [(account.kind === 'card' ? 'card:' : 'wallet:') + account.id, account]))
  const feedback = useConnectionFeedback()
  const unavailable = useUnavailableOfflineData(ready)
  const [searchParams, setSearchParams] = useSearchParams()
  const requested = searchParams.get('view')
  const view: ReminderView = requested === 'unread' || requested === 'archived' ? requested : 'all'
  const [visible, setVisible] = useState(pageSize)
  const [status, setStatus] = useState('')
  const page = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const pendingFocus = useRef<number | null>(null)
  const entries = views[view]
  const shown = entries.slice(0, visible)
  const offline = feedback?.state === 'offline'

  useLayoutEffect(() => {
    if (pendingFocus.current === null) return
    const index = pendingFocus.current
    pendingFocus.current = null
    if (document.activeElement && document.activeElement !== document.body) return
    const titles = page.current?.querySelectorAll<HTMLElement>('[data-entry-title]')
    const target = titles?.[Math.min(index, titles.length - 1)] ?? heading.current
    target?.focus({ preventScroll: true })
    if (target !== heading.current) target?.scrollIntoView?.({ block: 'nearest', behavior: 'instant' })
  }, [entries])

  const changeView = (next: ReminderView) => {
    const params = new URLSearchParams(searchParams)
    if (next === 'all') params.delete('view')
    else params.set('view', next)
    setVisible(pageSize)
    setStatus('')
    setSearchParams(params, { replace: true, preventScrollReset: true })
  }

  const apply = (change: ReminderAction, message: string, index: number | null = null) => {
    pendingFocus.current = index
    setStatus(message)
    update.mutate(change, {
      onError: failure => {
        setStatus('')
        alerts.error(failure instanceof Error ? failure.message : 'Could not update notifications. Try again.')
      },
    })
  }

  if (unavailable) return <div className="wrap-anywhere"><OfflineDataState /></div>

  const renderEntry = (entry: ReminderEntry, index: number) => {
    const [first] = entry.reminders
    const { name, reminders } = entry
    const grouped = reminders.length > 1
    const key = first.scheduleId && sources.get(first.scheduleId)
    const shortfall = key && !offline && !accounts.isError && view !== 'archived'
      ? sourceShortfall(balances.get(key), entry.amount) : null
    const titleId = `notice-${first.kind}-${first.id}`
    const openReminder = () => {
      if (!entry.read && !offline) update.mutate({ action: 'read', items: reminders })
    }
    return (
      <li key={entry.key} className="notice-row" data-unread={!entry.read}>
        <article aria-labelledby={titleId}>
          <div className="notice-copy">
            <h3 id={titleId} data-entry-title tabIndex={-1} dir="auto">
              {!entry.read && <span className="notice-dot" aria-hidden="true" />}
              {name}
              {!entry.read && <span className="sr-only">, unread</span>}
            </h3>
            <p data-tone={entry.urgency}>
              {grouped ? `${reminders.length} overdue payments · oldest ${formatDate(first.dueDate)}` : dueText(first)}
            </p>
            {shortfall && <p className="schedule-shortfall">{shortfall}</p>}
            {view === 'archived' && <p>{snoozeText(entry)}</p>}
          </div>
          <strong className="notice-amount">
            {reportCurrency.format(entry.amount)}
            {grouped && <span>in total</span>}
          </strong>
          {grouped && (
            <details className="notice-dates">
              <summary>Show {reminders.length} dates</summary>
              <ol>
                {reminders.map(reminder => (
                  <li key={reminder.id}>
                    <Link to={reminderPath(reminder)} onClick={openReminder}
                      aria-label={`${actionLabels[reminder.type]} for ${name}, due ${formatDate(reminder.dueDate)}`}>
                      <span>{formatDate(reminder.dueDate)}</span>
                      <span>{reportCurrency.format(reminder.amount)}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            </details>
          )}
          <div className="notice-actions">
            <Link className="notice-primary" to={reminderPath(first)} onClick={openReminder}
              aria-label={`${actionLabels[entry.type]} for ${name}${grouped ? `, due ${formatDate(first.dueDate)}` : ''}`}>
              {grouped ? `${actionLabels[entry.type]} (oldest)` : actionLabels[entry.type]}
            </Link>
            {view === 'archived' ? (
              <button type="button" disabled={offline} aria-label={`Restore ${name}`}
                onClick={() => apply({ action: 'restore', items: reminders }, `${name} restored.`, index)}>Restore</button>
            ) : (
              <>
                <button type="button" disabled={offline} aria-label={`Mark ${name} as ${entry.read ? 'unread' : 'read'}`}
                  onClick={() => apply(
                    { action: entry.read ? 'unread' : 'read', items: reminders },
                    `${name} marked as ${entry.read ? 'unread' : 'read'}.`, index,
                  )}>Mark {entry.read ? 'unread' : 'read'}</button>
                <button type="button" disabled={offline} aria-label={`Dismiss ${name}`}
                  onClick={() => apply({ action: 'dismiss', items: reminders }, `${name} dismissed. Find it under Archived.`, index)}>Dismiss</button>
                <details className="notice-snooze">
                  <summary aria-label={`Snooze ${name}`}>Snooze</summary>
                  <div>
                    {snoozeOptions(entry, today).map(option => (
                      <button key={option.until} type="button" disabled={offline}
                        onClick={() => apply(
                          { action: 'snooze', items: reminders, until: option.until },
                          `${name} snoozed until ${formatDate(option.until)}.`, index,
                        )}>{option.label}</button>
                    ))}
                  </div>
                </details>
              </>
            )}
          </div>
        </article>
      </li>
    )
  }

  return (
    <div ref={page} className="notifications-design">
      <header className="notice-header">
        <h1 ref={heading} tabIndex={-1}>Notifications</h1>
        {views.unread.length > 0 && (
          <button type="button" disabled={offline} onClick={() => apply(
            { action: 'read', items: views.unread.flatMap(entry => entry.reminders.filter(item => !item.read)) },
            'All notifications marked as read.', 0,
          )}>
            <CheckCheck size={18} aria-hidden="true" />
            Mark all as read
          </button>
        )}
      </header>
      <p className="sr-only" role="status">{status}</p>

      {!ready && error ? (
        <section role="alert" className="notice-empty">
          <h2>Notifications are unavailable</h2>
          <p>Check your connection and try again.</p>
          <button type="button" className="notice-primary" onClick={() => void retry()}>Retry</button>
        </section>
      ) : !ready ? (
        <div className="notice-loading motion-safe:animate-pulse" role="status" aria-busy="true" aria-label="Loading notifications" />
      ) : (
        <>
          {error && (
            <div role="alert" className="notice-banner">
              <p>Could not refresh. These notifications may be out of date.</p>
              <button type="button" disabled={refreshing} onClick={() => void retry()}>{refreshing ? 'Refreshing…' : 'Retry'}</button>
            </div>
          )}
          <SegmentedControl<ReminderView>
            className="notice-filter"
            label="Show notifications"
            value={view}
            onChange={changeView}
            options={[
              { value: 'all', label: `All (${views.all.length})` },
              { value: 'unread', label: `Unread (${views.unread.length})` },
              { value: 'archived', label: `Archived (${views.archived.length})` },
            ]}
          />
          {entries.length === 0 ? (
            <section className="notice-empty">
              <BellRing size={34} strokeWidth={1.6} aria-hidden="true" />
              <h2>{emptyMessages[view].title}</h2>
              <p>{emptyMessages[view].text}</p>
              {view === 'all' && <Link to={paymentPath('recurring')} className="notice-primary">Go to Recurring payments</Link>}
            </section>
          ) : (
            <>
              {sections.map(({ title, urgency }) => {
                const total = entries.filter(entry => entry.urgency === urgency).length
                const rows = shown.flatMap((entry, index) => entry.urgency === urgency ? [renderEntry(entry, index)] : [])
                return rows.length > 0 && (
                  <section key={urgency} aria-labelledby={`notices-${urgency}`} className="notice-group">
                    <h2 id={`notices-${urgency}`}>{title} <span>({total})</span></h2>
                    <ul>{rows}</ul>
                  </section>
                )
              })}
              {entries.length > visible && (
                <div className="notice-more">
                  <p>Showing {visible} of {entries.length.toLocaleString('en-PH')}</p>
                  <button type="button" onClick={() => setVisible(visible + pageSize)}>
                    Show {Math.min(pageSize, entries.length - visible)} more
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}
