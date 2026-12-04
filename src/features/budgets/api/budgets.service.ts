import { supabase } from '@/shared/api/supabase'
import { AppError } from '@/shared/lib/errors'
import { toDateInputValue } from '@/shared/lib/date'
import type { TransactionCategory } from '@/features/categories/model'
import type { Budget, BudgetFormValues, BudgetPeriod } from '@/features/budgets/model/budgets.types'

type RawBudgetRow = {
  category?: TransactionCategory | TransactionCategory[] | null
  category_id: string
  created_at: string | null
  id: string
  limit_amount: number | string | null
  period: string | null
}

type ExpenseTransactionRow = {
  amount: number | string | null
  category_id: string | null
  transaction_date: string
}

const budgetPeriods: BudgetPeriod[] = ['weekly', 'monthly', 'yearly']

const toNumber = (value: unknown) => Number(value ?? 0)

const clampPercent = (value: number) => Math.min(100, Math.max(0, value))

const firstRelation = <T>(value: T | T[] | null | undefined) =>
  Array.isArray(value) ? (value[0] ?? null) : (value ?? null)

const parseBudgetPeriod = (value: string | null): BudgetPeriod =>
  budgetPeriods.includes(value as BudgetPeriod)
    ? (value as BudgetPeriod)
    : 'monthly'

const getPeriodStart = (period: BudgetPeriod) => {
  const now = new Date()

  if (period === 'weekly') {
    const start = new Date(now)
    start.setDate(now.getDate() - now.getDay())
    return toDateInputValue(start)
  }

  if (period === 'yearly') {
    return toDateInputValue(new Date(now.getFullYear(), 0, 1))
  }

  return toDateInputValue(new Date(now.getFullYear(), now.getMonth(), 1))
}

const getExpenseTotalsByCategory = (
  expenses: ExpenseTransactionRow[],
  startDate: string,
) =>
  expenses.reduce<Record<string, number>>((totals, transaction) => {
    if (!transaction.category_id || transaction.transaction_date < startDate) {
      return totals
    }

    totals[transaction.category_id] =
      (totals[transaction.category_id] ?? 0) + toNumber(transaction.amount)

    return totals
  }, {})

const mapBudget = (
  budget: RawBudgetRow,
  expenses: ExpenseTransactionRow[],
): Budget => {
  const period = parseBudgetPeriod(budget.period)
  const spentByCategory = getExpenseTotalsByCategory(
    expenses,
    getPeriodStart(period),
  )
  const limitAmount = toNumber(budget.limit_amount)
  const spentAmount = spentByCategory[budget.category_id] ?? 0

  return {
    category: firstRelation(budget.category),
    categoryId: budget.category_id,
    createdAt: budget.created_at,
    id: budget.id,
    limitAmount,
    period,
    progress:
      limitAmount > 0
        ? clampPercent(Math.round((spentAmount / limitAmount) * 100))
        : 0,
    remainingAmount: limitAmount - spentAmount,
    spentAmount,
  }
}

const fetchBudgetRows = async (userId: string) => {
  const { data, error } = await supabase
    .from('budgets')
    .select(
      'id, category_id, limit_amount, period, created_at, category:categories(id, name, type, icon, color)',
    )
    .retry(false)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .overrideTypes<RawBudgetRow[]>()

  if (error) throw AppError.from(error)
  return data ?? []
}

const fetchBudgetExpenses = async (userId: string): Promise<ExpenseTransactionRow[]> => {
  const yearStart = toDateInputValue(new Date(new Date().getFullYear(), 0, 1))
  const today = toDateInputValue()

  const { data, error } = await supabase
    .from('transactions')
    .select('category_id, amount, transaction_date')
    .retry(false)
    .eq('user_id', userId)
    .eq('type', 'expense')
    .gte('transaction_date', yearStart)
    .lte('transaction_date', today)

  if (error) throw AppError.from(error)
  return data ?? []
}

export const fetchBudgets = async (userId: string): Promise<Budget[]> => {
  const [rows, expenses] = await Promise.allSettled([
    fetchBudgetRows(userId),
    fetchBudgetExpenses(userId),
  ])

  if (rows.status === 'rejected') throw rows.reason
  if (expenses.status === 'rejected') throw expenses.reason

  return rows.value.map((budget) => mapBudget(budget, expenses.value))
}

export const createBudget = async (
  userId: string,
  values: BudgetFormValues,
) => {
  const { error } = await supabase.from('budgets').insert({
    category_id: values.categoryId,
    limit_amount: values.limitAmount,
    period: values.period,
    user_id: userId,
  })

  if (error) throw AppError.from(error)
}

export const updateBudget = async (
  userId: string,
  budgetId: string,
  values: BudgetFormValues,
) => {
  const { error } = await supabase
    .from('budgets')
    .update({
      category_id: values.categoryId,
      limit_amount: values.limitAmount,
      period: values.period,
      updated_at: new Date().toISOString(),
    })
    .eq('id', budgetId)
    .eq('user_id', userId)

  if (error) throw AppError.from(error)
}

export const deleteBudget = async (userId: string, budgetId: string) => {
  const { error } = await supabase
    .from('budgets')
    .delete()
    .eq('id', budgetId)
    .eq('user_id', userId)

  if (error) throw AppError.from(error)
}
