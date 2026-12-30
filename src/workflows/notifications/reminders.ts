import { getDebtUrgency, type Debt } from '@/features/debts/model'
import { reminderKey, type ReminderRef, type ReminderState } from '@/features/notifications/model'
import { openObligations, type RecurringSchedule } from '@/features/recurring/model'
import { getDueUrgency, type DueUrgency } from '@/shared/lib/financialDate'

export type ReminderUrgency = Exclude<DueUrgency['status'], 'future'>
export type ReminderView = 'all' | 'unread' | 'archived'

export type Reminder = ReminderRef & {
  name: string
  type: 'expense' | 'repayment' | 'debt'
  scheduleId: string | null
  dueDate: string
  days: number
  urgency: ReminderUrgency
  amount: number
  read: boolean
  dismissed: boolean
  snoozedUntil: string | null
}

export type ReminderEntry = {
  key: string
  name: string
  type: Reminder['type']
  urgency: ReminderUrgency
  reminders: Reminder[]
  amount: number
  read: boolean
}

const urgencyOrder: Record<ReminderUrgency, number> = { overdue: 0, today: 1, upcoming: 2 }

export function deriveReminders(
  schedules: RecurringSchedule[], debts: Debt[], states: ReminderState[], today: string,
): Reminder[] {
  const saved = new Map(states.map(state => [reminderKey(state), state]))
  const reminders: Reminder[] = []
  const add = (
    source: Pick<Reminder, 'kind' | 'id' | 'name' | 'type' | 'scheduleId' | 'dueDate' | 'amount'>,
    urgency: DueUrgency | null, reopenedCount: number,
  ) => {
    if (!urgency || urgency.status === 'future') return
    const revision = `${urgency.status}:${source.dueDate}:${Math.round(source.amount * 100)}:${reopenedCount}`
    const state = saved.get(reminderKey({ ...source, revision }))
    reminders.push({
      ...source,
      revision,
      days: urgency.days,
      urgency: urgency.status,
      read: state?.read ?? false,
      dismissed: state?.dismissed ?? false,
      snoozedUntil: state?.snoozedUntil && state.snoozedUntil > today ? state.snoozedUntil : null,
    })
  }

  const planned = new Set<string>()
  for (const schedule of schedules) {
    if (schedule.debtId && (schedule.status === 'active' || schedule.status === 'paused')) planned.add(schedule.debtId)
    if (schedule.reminderDays === null) continue
    for (const { occurrence, remaining } of openObligations(schedule)) {
      const urgency = getDueUrgency(occurrence.dueDate, today)
      if (!urgency || urgency.days > schedule.reminderDays) continue
      add({
        kind: 'occurrence', id: occurrence.id, name: schedule.name, scheduleId: schedule.id,
        type: schedule.debtId ? 'repayment' : 'expense', dueDate: occurrence.dueDate, amount: remaining,
      }, urgency, occurrence.reopenedCount)
    }
  }
  for (const debt of debts) {
    if (!debt.dueDate || planned.has(debt.id)) continue
    add({
      kind: 'debt', id: debt.id, name: debt.providerName, scheduleId: null, type: 'debt',
      dueDate: debt.dueDate, amount: debt.outstandingAmount,
    }, getDebtUrgency(debt, today), debt.reopenedCount)
  }
  return reminders.sort((a, b) => urgencyOrder[a.urgency] - urgencyOrder[b.urgency]
    || a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
}

export function groupReminders(reminders: Reminder[]): ReminderEntry[] {
  const entries = new Map<string, Reminder[]>()
  for (const reminder of reminders) {
    const key = reminder.urgency === 'overdue' && reminder.scheduleId ? `overdue:${reminder.scheduleId}` : `${reminder.kind}:${reminder.id}`
    const group = entries.get(key)
    if (group) group.push(reminder)
    else entries.set(key, [reminder])
  }
  return [...entries].map(([key, items]) => ({
    key,
    name: items[0].name,
    type: items[0].type,
    urgency: items[0].urgency,
    reminders: items,
    amount: items.reduce((sum, item) => sum + Math.round(item.amount * 100), 0) / 100,
    read: items.every(item => item.read),
  }))
}

export function splitReminders(reminders: Reminder[]) {
  const archived = groupReminders(reminders.filter(item => item.dismissed || item.snoozedUntil))
  const all = groupReminders(reminders.filter(item => !item.dismissed && !item.snoozedUntil))
  return { all, archived, unread: all.filter(entry => !entry.read) }
}

function addCalendarDays(date: string, days: number) {
  const next = new Date(date)
  next.setUTCDate(next.getUTCDate() + days)
  return next.toISOString().slice(0, 10)
}

export function snoozeOptions(entry: ReminderEntry, today: string) {
  const tomorrow = { label: 'Until tomorrow', until: addCalendarDays(today, 1) }
  if (entry.urgency === 'today') return [tomorrow]
  if (entry.urgency === 'overdue') return [tomorrow, { label: 'For 3 days', until: addCalendarDays(today, 3) }]
  const due = { label: 'Until it’s due', until: entry.reminders[0].dueDate }
  return due.until === tomorrow.until ? [due] : [tomorrow, due]
}

export function reminderPath(reminder: Reminder) {
  return reminder.kind === 'debt'
    ? `/debts?pay=${encodeURIComponent(reminder.id)}&from=notifications`
    : `/recurring?payment=${encodeURIComponent(reminder.id)}&from=notifications`
}
