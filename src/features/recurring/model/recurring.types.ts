export type IntervalUnit = 'week' | 'month' | 'year'

export type RecurringTerms = {
  startDate: string
  intervalUnit: IntervalUnit
  intervalCount: number
  endDate: string | null
  installmentCount: number | null
}

export type RecurringDraft = RecurringTerms & {
  id: string
  name: string
  amount: number
  categoryId: string | null
  debtId: string | null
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
  scheduledDate: string
  amount: number
  paidAmount: number
  note: string | null
  status: 'open' | 'paid' | 'skipped'
  isOverridden: boolean
  skipReason: 'requested' | 'paused' | null
  reopenedCount: number
}

export type RecurringPayment = {
  id: string
  scheduleId: string
  occurrenceId: string
  origin: 'recorded' | 'linked'
  amount: number
  appliedAmount: number
  paymentDate: string
  originalAmount: number
  originalPaymentDate: string
  sourceName: string | null
  note: string | null
  status: 'completed' | 'reversed' | 'unlinked'
  reversedAt: string | null
  transactionId: string | null
  debtPaymentId: string | null
}

export type RecurringDebt = {
  providerName: string
  outstandingAmount: number
  status: string
}

export type RecurringStatus = 'active' | 'paused' | 'completed' | 'cancelled'

export type RecurringSchedule = RecurringDraft & {
  status: RecurringStatus
  pausedOn: string | null
  version: number
  debt: RecurringDebt | null
  occurrences: RecurringOccurrence[]
  payments: RecurringPayment[]
}

export type RecurringObligation = {
  schedule: RecurringSchedule
  occurrence: RecurringOccurrence
  remaining: number
}

export type PaymentCandidate = {
  ledgerId: string
  description: string
  paymentDate: string
  amount: number
  availableAmount: number
  sourceName: string | null
  categoryName: string | null
  matchesSource: boolean
  matchesCategory: boolean
  matchesName: boolean
}

export type RecurringPaymentRequest = {
  requestId: string
  occurrenceId: string
  amount: number
  paymentDate: string
  categoryId: string | null
  cardId: string | null
  walletId: string | null
  note: string | null
}

export type ScheduleEdit = {
  draft: RecurringDraft
  version: number
  fromSequence: number
}

export type OccurrenceEdit = {
  id: string
  version: number
  dueDate: string
  amount: number
  note: string | null
}

export type RecurringChange =
  | { action: 'skip', id: string, version: number }
  | { action: 'pause' | 'cancel', id: string, version: number }
  | { action: 'resume', id: string, version: number, restartDate: string | null }
  | { action: 'unlink', id: string }
