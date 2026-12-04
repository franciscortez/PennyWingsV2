import { z } from 'zod'
import { moneyValue } from '@/shared/lib/money-schema'

const budgetPeriods = ['weekly', 'monthly', 'yearly'] as const

export const budgetSchema = z.object({
  categoryId: z.string().trim().min(1, 'Choose a category.'),
  limitAmount: moneyValue('a budget limit'),
  period: z.enum(budgetPeriods),
})
