import { z } from 'zod'

import { firstDueDate } from './recurringCalendar'

export const recurringFormSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(160, 'Use 160 characters or fewer.'),
  amount: z.string()
    .regex(/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/, 'Enter an amount with up to two decimal places.')
    .transform(Number)
    .pipe(z.number().positive('Enter an amount greater than zero.')
      .lt(1_000_000_000_000, 'Enter an amount below ₱1,000,000,000,000.00.')),
  categoryId: z.string().min(1, 'Choose an expense category.'),
  startDate: firstDueDate,
  reminderDays: z.enum(['off', '0', '1', '2', '3']).transform(days => days === 'off' ? null : Number(days)),
  note: z.string().trim().max(1000, 'Use 1,000 characters or fewer.').transform(note => note || null),
})
