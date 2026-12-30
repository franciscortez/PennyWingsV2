import { debtTypeLabels, type Debt } from '@/features/debts/model'
import {
  cadenceLabel,
  plannedDebtIds,
  summarizeRecurring,
  toCentavos,
  type RecurringSchedule,
} from '@/features/recurring/model'

type NextPayment = {
  kind: 'debt' | 'repayment' | 'expense'
  id: string
  name: string
  detail: string
  dueDate: string | null
  amount: number
  overdueCount: number
}

export function paymentOverview(debts: Debt[], schedules: RecurringSchedule[], today: string) {
  const { rows, upcoming } = summarizeRecurring(schedules, today)
  const planned = plannedDebtIds(schedules)
  const payments: NextPayment[] = []
  let outstanding = 0n

  for (const debt of debts) {
    if (debt.status !== 'outstanding' || debt.outstandingAmount <= 0) continue
    outstanding += toCentavos(debt.outstandingAmount)
    if (planned.has(debt.id)) continue
    payments.push({
      kind: 'debt',
      id: debt.id,
      name: debt.providerName,
      detail: debtTypeLabels[debt.debtType],
      dueDate: debt.dueDate,
      amount: debt.outstandingAmount,
      overdueCount: 0,
    })
  }

  for (const { schedule, next, overdueCount } of rows) {
    if (!next) continue
    payments.push({
      kind: schedule.debtId ? 'repayment' : 'expense',
      id: next.occurrence.id,
      name: schedule.name,
      detail: schedule.debt ? `Repayment · ${schedule.debt.providerName}` : cadenceLabel(schedule),
      dueDate: next.occurrence.dueDate,
      amount: next.remaining,
      overdueCount,
    })
  }

  payments.sort((a, b) => {
    if (!a.dueDate && b.dueDate) return 1
    if (a.dueDate && !b.dueDate) return -1
    return (a.dueDate ?? '').localeCompare(b.dueDate ?? '') || a.name.localeCompare(b.name) || a.id.localeCompare(b.id)
  })

  return { outstanding, upcoming, payments }
}
