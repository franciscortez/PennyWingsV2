import { fetchBudgets } from '@/features/budgets/api'
import { fetchExpenseCategories } from '@/features/categories/api'
import { fetchGoals } from '@/features/goals/api'
import type { MonitoringData } from './monitoring.types'

export const emptyMonitoringData: MonitoringData = {
  budgets: [],
  expenseCategories: [],
  goals: [],
  summary: {
    averageBudgetProgress: 0,
    averageGoalProgress: 0,
    budgetLimitTotal: 0,
    budgetSpentTotal: 0,
    dueSoonGoals: 0,
    goalCurrentTotal: 0,
    goalTargetTotal: 0,
  },
}

const clampPercent = (value: number) => Math.min(100, Math.max(0, value))

export const loadMonitoringData = async (userId: string): Promise<MonitoringData> => {
  const [budgetResult, goalResult, categoryResult] = await Promise.allSettled([
    fetchBudgets(userId),
    fetchGoals(userId),
    fetchExpenseCategories(userId),
  ])

  if (budgetResult.status === 'rejected') throw budgetResult.reason
  if (goalResult.status === 'rejected') throw goalResult.reason
  if (categoryResult.status === 'rejected') throw categoryResult.reason

  const budgets = budgetResult.value
  const goals = goalResult.value
  const budgetSpentTotal = budgets.reduce(
    (sum, budget) => sum + budget.spentAmount,
    0,
  )
  const budgetLimitTotal = budgets.reduce(
    (sum, budget) => sum + budget.limitAmount,
    0,
  )
  const goalCurrentTotal = goals.reduce(
    (sum, goal) => sum + goal.currentAmount,
    0,
  )
  const goalTargetTotal = goals.reduce(
    (sum, goal) => sum + goal.targetAmount,
    0,
  )

  return {
    budgets,
    expenseCategories: categoryResult.value,
    goals,
    summary: {
      averageBudgetProgress:
        budgetLimitTotal > 0
          ? clampPercent(Math.round((budgetSpentTotal / budgetLimitTotal) * 100))
          : 0,
      averageGoalProgress:
        goalTargetTotal > 0
          ? clampPercent(Math.round((goalCurrentTotal / goalTargetTotal) * 100))
          : 0,
      budgetLimitTotal,
      budgetSpentTotal,
      dueSoonGoals: goals.filter(
        (goal) => goal.daysLeft !== null && goal.daysLeft >= 0 && goal.daysLeft <= 30,
      ).length,
      goalCurrentTotal,
      goalTargetTotal,
    },
  }
}
