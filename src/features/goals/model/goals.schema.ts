import { z } from 'zod'
import { moneyValue } from '@/shared/lib/money-schema'

const optionalMoneyValue = z.preprocess(
  (value) => (value === '' ? 0 : value),
  z.coerce.number().min(0, 'Saved amount cannot be negative.'),
)

export const goalSchema = z
  .object({
    currentAmount: optionalMoneyValue,
    linkedCardId: z.string().nullable(),
    linkedWalletId: z.string().nullable(),
    name: z.string().trim().min(1, 'Goal name is required.'),
    targetAmount: moneyValue('a target amount'),
    targetDate: z.string().trim().nullable(),
  })
  .refine((data) => data.currentAmount <= data.targetAmount, {
    message: 'Saved amount cannot be greater than the target.',
    path: ['currentAmount'],
  })
  .refine((data) => !(data.linkedCardId && data.linkedWalletId), {
    message: 'Choose only one linked account.',
    path: ['linkedCardId'],
  })
