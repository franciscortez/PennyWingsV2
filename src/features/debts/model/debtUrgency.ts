import { getDueUrgency } from '@/shared/lib/financialDate'
import type { Debt } from './debts.types'

export function getDebtUrgency(debt: Debt, today: string) {
  if (debt.status !== 'outstanding' || debt.outstandingAmount <= 0) return null
  return getDueUrgency(debt.dueDate, today)
}
