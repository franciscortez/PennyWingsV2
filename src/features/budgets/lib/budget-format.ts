import type { BudgetPeriod } from '@/features/budgets/model/budgets.types'

export const formatPeriod = (period: BudgetPeriod) =>
  period.charAt(0).toUpperCase() + period.slice(1)
