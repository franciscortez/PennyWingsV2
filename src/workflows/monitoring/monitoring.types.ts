import type { Budget } from '@/features/budgets/model'
import type { TransactionCategory } from '@/features/categories/model'
import type { Goal } from '@/features/goals/model'

export type MonitoringData = {
  budgets: Budget[]
  expenseCategories: TransactionCategory[]
  goals: Goal[]
  summary: {
    averageBudgetProgress: number
    averageGoalProgress: number
    budgetLimitTotal: number
    budgetSpentTotal: number
    dueSoonGoals: number
    goalCurrentTotal: number
    goalTargetTotal: number
  }
}
