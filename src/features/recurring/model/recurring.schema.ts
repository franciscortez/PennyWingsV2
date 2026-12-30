import { z } from 'zod'

import { firstDueDate } from './recurringCalendar'

export const moneyField = z.string()
  .regex(/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/, 'Enter an amount with up to two decimal places.')
  .transform(Number)
  .pipe(z.number().positive('Enter an amount greater than zero.')
    .lt(1_000_000_000_000, 'Enter an amount below ₱1,000,000,000,000.00.'))

export const noteField = z.string().trim().max(1000, 'Use 1,000 characters or fewer.').transform(note => note || null)

const wholeNumber = (max: number, message: string) => z.string().regex(/^\d+$/, message).transform(Number)
  .pipe(z.number().min(1, message).max(max, message))

export const frequencies = {
  weekly: { label: 'Every week', unit: 'week', count: 1 },
  fortnightly: { label: 'Every 2 weeks', unit: 'week', count: 2 },
  monthly: { label: 'Every month', unit: 'month', count: 1 },
  quarterly: { label: 'Every 3 months', unit: 'month', count: 3 },
  yearly: { label: 'Every year', unit: 'year', count: 1 },
  custom: { label: 'Custom', unit: 'month', count: 2 },
} as const

export type Frequency = keyof typeof frequencies

export const recurringFormSchema = z.object({
  kind: z.enum(['expense', 'debt']).default('expense'),
  name: z.string().trim().min(1, 'Enter a name.').max(160, 'Use 160 characters or fewer.'),
  amount: moneyField,
  categoryId: z.string().default(''),
  debtId: z.string().default(''),
  startDate: firstDueDate,
  frequency: z.enum(['weekly', 'fortnightly', 'monthly', 'quarterly', 'yearly', 'custom']).default('monthly'),
  customCount: z.string().default('2'),
  customUnit: z.enum(['week', 'month', 'year']).default('month'),
  ends: z.enum(['never', 'date', 'count']).default('never'),
  endDate: z.string().default(''),
  installmentCount: z.string().default(''),
  reminderDays: z.enum(['off', '0', '1', '2', '3']).transform(days => days === 'off' ? null : Number(days)),
  note: noteField,
}).transform((values, context) => {
  const fail = (path: string, message: string) => context.addIssue({ code: 'custom', path: [path], message })
  if (values.kind === 'expense' && !values.categoryId) fail('categoryId', 'Choose an expense category.')
  if (values.kind === 'debt' && !values.debtId) fail('debtId', 'Choose a debt.')

  let intervalCount: number = frequencies[values.frequency].count
  if (values.frequency === 'custom') {
    const parsed = wholeNumber(99, 'Enter a whole number from 1 to 99.').safeParse(values.customCount)
    if (parsed.success) intervalCount = parsed.data
    else fail('customCount', parsed.error.issues[0].message)
  }
  let installmentCount: number | null = null
  if (values.ends === 'count') {
    const parsed = wholeNumber(1200, 'Enter a whole number from 1 to 1,200.').safeParse(values.installmentCount)
    if (parsed.success) installmentCount = parsed.data
    else fail('installmentCount', parsed.error.issues[0].message)
  }
  if (values.ends === 'date') {
    if (!z.iso.date().safeParse(values.endDate).success) fail('endDate', 'Enter a valid end date.')
    else if (values.endDate < values.startDate) fail('endDate', 'Choose an end date on or after the first due date.')
  }

  return {
    name: values.name,
    amount: values.amount,
    categoryId: values.kind === 'expense' ? values.categoryId : null,
    debtId: values.kind === 'debt' ? values.debtId : null,
    startDate: values.startDate,
    intervalUnit: values.frequency === 'custom' ? values.customUnit : frequencies[values.frequency].unit,
    intervalCount,
    endDate: values.ends === 'date' ? values.endDate : null,
    installmentCount,
    reminderDays: values.reminderDays,
    note: values.note,
  }
})
