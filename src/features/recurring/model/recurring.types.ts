export type RecurringDraft = {
  id: string
  name: string
  amount: number
  categoryId: string
  startDate: string
  cardId: string | null
  walletId: string | null
  note: string | null
  reminderDays: number | null
}

export type RecurringOccurrence = {
  id: string
  scheduleId: string
  sequence: number
  dueDate: string
  amount: number
  note: string | null
}

export type RecurringSchedule = RecurringDraft & {
  occurrences: RecurringOccurrence[]
}
