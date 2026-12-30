import type { Debt } from '@/features/debts/model'
import type { RecurringSchedule } from '@/features/recurring/model'

export function plan(id: string, dues: string[], values: Partial<RecurringSchedule> = {}): RecurringSchedule {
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

export const debt = (values: Partial<Debt> = {}): Debt => ({
  id: 'debt', userId: 'owner', providerName: 'Atome', debtType: 'bnpl', originalAmount: 3000, outstandingAmount: 1200,
  reopenedCount: 0, dueDate: '2027-01-17', note: null, status: 'outstanding', paidAt: null, createdAt: '', updatedAt: '', ...values,
})
