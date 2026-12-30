import { describe, expect, it } from 'vitest'

import type { Debt } from '@/features/debts/model'
import { applyReminderAction } from '@/features/notifications/model'
import type { RecurringSchedule } from '@/features/recurring/model'
import { badgeText, unreadLabel } from '@/shared/lib/notificationCount'
import { deriveReminders, reminderPath, snoozeOptions, splitReminders } from '@/workflows/notifications/reminders'

const today = '2027-01-15'

function plan(id: string, dues: string[], values: Partial<RecurringSchedule> = {}): RecurringSchedule {
  return {
    id, name: id, amount: 549, categoryId: 'bills', debtId: null, debt: null, startDate: dues[0], intervalUnit: 'month',
    intervalCount: 1, endDate: null, installmentCount: null, cardId: null, walletId: null, note: null, reminderDays: 3,
    status: 'active', pausedOn: null, version: 1, payments: [],
    occurrences: dues.map((dueDate, index) => ({
      id: `${id}-${index + 1}`, scheduleId: id, sequence: index + 1, dueDate, scheduledDate: dueDate, amount: 549,
      paidAmount: 0, note: null, status: 'open', isOverridden: false, skipReason: null, reopenedCount: 0,
    })),
    ...values,
  }
}

const debt = (values: Partial<Debt> = {}): Debt => ({
  id: 'debt', userId: 'owner', providerName: 'Atome', debtType: 'bnpl', originalAmount: 3000, outstandingAmount: 1200,
  reopenedCount: 0, dueDate: '2027-01-17', note: null, status: 'outstanding', paidAt: null, createdAt: '', updatedAt: '', ...values,
})

const derive = (plans: RecurringSchedule[], debts: Debt[] = [], states: Parameters<typeof deriveReminders>[2] = [], date = today) =>
  deriveReminders(plans, debts, states, date)

describe('payment reminders', () => {
  it('respects each schedule’s lead time and keeps reminders off when asked', () => {
    const due = ['2027-01-15', '2027-01-16', '2027-01-18', '2027-01-19']
    const ids = (reminderDays: number | null) => derive([plan('bill', due, { reminderDays })]).map(item => item.id)
    expect(ids(3)).toEqual(['bill-1', 'bill-2', 'bill-3'])
    expect(ids(1)).toEqual(['bill-1', 'bill-2'])
    expect(ids(0)).toEqual(['bill-1'])
    expect(ids(null)).toEqual([])
  })

  it('replaces a debt’s own reminder while a plan is live, even with plan reminders off', () => {
    const linked = (values: Partial<RecurringSchedule>) => plan('loan', ['2027-01-15'], {
      debtId: 'debt', debt: { providerName: 'Atome', outstandingAmount: 1200, status: 'outstanding' }, ...values,
    })
    expect(derive([linked({})], [debt()]).map(item => item.type)).toEqual(['repayment'])
    expect(derive([linked({ reminderDays: null })], [debt()])).toEqual([])
    expect(derive([linked({ status: 'paused', pausedOn: '2027-01-01' })], [debt()])).toEqual([])
    expect(derive([linked({ status: 'cancelled' })], [debt()]).map(item => item.type)).toEqual(['debt'])
    expect(derive([], [debt({ dueDate: '2027-01-19' }), debt({ id: 'paid', status: 'paid' }), debt({ id: 'none', dueDate: null })])).toEqual([])
  })

  it('groups overdue payments of one schedule and orders by urgency', () => {
    const { all } = splitReminders(derive([
      plan('Soon', ['2027-01-17']), plan('Cinema', ['2026-11-15', '2026-12-15', '2027-01-15']), plan('Gym', ['2027-01-10']),
    ]))
    expect(all.map(entry => [entry.name, entry.urgency, entry.reminders.length, entry.amount])).toEqual([
      ['Cinema', 'overdue', 2, 1098], ['Gym', 'overdue', 1, 549], ['Cinema', 'today', 1, 549], ['Soon', 'upcoming', 1, 549],
    ])
  })

  it('brings a dismissed reminder back when the due state, amount or reversal changes', () => {
    const bill = plan('bill', ['2027-01-17'])
    const states = applyReminderAction([], { action: 'dismiss', items: derive([bill]) })
    const active = (value: RecurringSchedule, date = today) => splitReminders(derive([value], [], states, date)).all.length
    expect(active(bill)).toBe(0)
    expect(active(bill, '2027-01-16')).toBe(0)
    expect(active(bill, '2027-01-17')).toBe(1)
    expect(active(bill, '2027-01-18')).toBe(1)
    const change = (values: object) => ({ ...bill, occurrences: [{ ...bill.occurrences[0], ...values }] })
    expect(active(change({ amount: 600 }))).toBe(1)
    expect(active(change({ reopenedCount: 1 }))).toBe(1)
  })

  it('returns a snoozed reminder as unread on its date and restores archived ones', () => {
    const bill = plan('bill', ['2027-01-01'])
    const items = derive([bill])
    let states = applyReminderAction([], { action: 'read', items })
    expect(splitReminders(derive([bill], [], states)).unread).toHaveLength(0)
    states = applyReminderAction(states, { action: 'snooze', items, until: '2027-01-16' })
    expect(splitReminders(derive([bill], [], states))).toMatchObject({ all: [], archived: [{ name: 'bill' }] })
    expect(splitReminders(derive([bill], [], states, '2027-01-16')).unread).toHaveLength(1)
    states = applyReminderAction(states, { action: 'restore', items })
    expect(splitReminders(derive([bill], [], states)).all).toHaveLength(1)
  })

  it('offers only snooze dates that can still hide the reminder', () => {
    const labels = (due: string) => snoozeOptions(splitReminders(derive([plan('bill', [due])])).all[0], today)
    expect(labels('2027-01-01')).toEqual([{ label: 'Until tomorrow', until: '2027-01-16' }, { label: 'For 3 days', until: '2027-01-18' }])
    expect(labels('2027-01-15')).toEqual([{ label: 'Until tomorrow', until: '2027-01-16' }])
    expect(labels('2027-01-16')).toEqual([{ label: 'Until it’s due', until: '2027-01-16' }])
    expect(labels('2027-01-18').map(option => option.until)).toEqual(['2027-01-16', '2027-01-18'])
  })

  it('links to the exact payment and caps only the visible badge', () => {
    const [occurrence, standalone] = derive([plan('bill', ['2027-01-15'])], [debt()])
    expect(reminderPath(occurrence)).toBe('/recurring?payment=bill-1&from=notifications')
    expect(reminderPath(standalone)).toBe('/debts?pay=debt&from=notifications')
    expect([badgeText(99), badgeText(128)]).toEqual(['99', '99+'])
    expect(unreadLabel(1000)).toBe('Notifications, 1,000 unread')
  })
})
