import type { TransactionCategory } from '@/features/categories/model'

export type BudgetPeriod = 'weekly' | 'monthly' | 'yearly'

export type Budget = {
  category: TransactionCategory | null
  categoryId: string
  createdAt: string | null
  id: string
  limitAmount: number
  period: BudgetPeriod
  progress: number
  remainingAmount: number
  spentAmount: number
}

export type BudgetFormValues = {
  categoryId: string
  limitAmount: number
  period: BudgetPeriod
}
