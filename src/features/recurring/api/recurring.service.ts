import type { Database, Tables } from '@/shared/api/database.types'
import { supabase } from '@/shared/api/supabase'
import { assertOnline } from '@/shared/lib/connectivity'
import { AppError } from '@/shared/lib/errors'
import type {
  IntervalUnit,
  OccurrenceEdit,
  PaymentCandidate,
  RecurringChange,
  RecurringDraft,
  RecurringOccurrence,
  RecurringPayment,
  RecurringPaymentRequest,
  RecurringSchedule,
  RecurringStatus,
  ScheduleEdit,
} from '@/features/recurring/model/recurring.types'

type Functions = Database['public']['Functions']
type PlanRow = Tables<'recurring_schedules'> & {
  debt: Pick<Tables<'debts'>, 'provider_name' | 'outstanding_amount' | 'status'> | null
}

const checkedMessages = new Set(['22023', '23505', 'P0002'])

function rejected(error: { code?: string, message?: string }, fallback: string) {
  if ((error.code && checkedMessages.has(error.code)) || error.message === 'Insufficient balance.') {
    return new AppError(error.message ?? fallback, { code: error.code, cause: error })
  }
  return AppError.from(error, fallback)
}

export async function createRecurringSchedule(draft: RecurringDraft): Promise<string> {
  assertOnline()
  const args = {
    p_id: draft.id,
    p_name: draft.name,
    p_amount: draft.amount,
    p_category_id: draft.categoryId,
    p_start_date: draft.startDate,
    p_card_id: draft.cardId,
    p_wallet_id: draft.walletId,
    p_note: draft.note,
    p_reminder_days: draft.reminderDays,
    p_interval_unit: draft.intervalUnit,
    p_interval_count: draft.intervalCount,
    p_end_date: draft.endDate,
    p_installment_count: draft.installmentCount,
    p_debt_id: draft.debtId,
  } as Functions['create_recurring_schedule_checked']['Args']

  const { data, error } = await supabase.rpc('create_recurring_schedule_checked', args)
  if (error) throw rejected(error, 'Could not save the schedule. Check the details and try again.')
  if (data !== draft.id) throw new AppError('Schedule not confirmed. Refresh and check your schedules.')
  return data
}

export async function updateRecurringSchedule({ draft, fromSequence, version }: ScheduleEdit) {
  assertOnline()
  const { error } = await supabase.rpc('update_recurring_schedule_checked', {
    p_id: draft.id,
    p_version: version,
    p_from_sequence: fromSequence,
    p_due_date: draft.startDate,
    p_name: draft.name,
    p_amount: draft.amount,
    p_category_id: draft.categoryId,
    p_card_id: draft.cardId,
    p_wallet_id: draft.walletId,
    p_note: draft.note,
    p_reminder_days: draft.reminderDays,
    p_interval_unit: draft.intervalUnit,
    p_interval_count: draft.intervalCount,
    p_end_date: draft.endDate,
    p_installment_count: draft.installmentCount,
  } as Functions['update_recurring_schedule_checked']['Args'])
  if (error) throw rejected(error, 'Could not update the schedule. Check the details and try again.')
}

export async function updateRecurringOccurrence(edit: OccurrenceEdit) {
  assertOnline()
  const { error } = await supabase.rpc('update_recurring_occurrence_checked', {
    p_id: edit.id,
    p_version: edit.version,
    p_due_date: edit.dueDate,
    p_amount: edit.amount,
    p_note: edit.note ?? undefined,
  })
  if (error) throw rejected(error, 'Could not update this payment. Try again.')
}

export async function changeRecurring(change: RecurringChange) {
  assertOnline()
  const target = 'version' in change ? { p_id: change.id, p_version: change.version } : null
  const request = change.action === 'resume'
    ? supabase.rpc('resume_recurring_schedule_checked', {
        p_id: change.id, p_version: change.version, p_restart_date: change.restartDate ?? undefined,
      })
    : !target ? supabase.rpc('unlink_recurring_payment_checked', { p_id: change.id })
      : change.action === 'skip' ? supabase.rpc('skip_recurring_occurrence_checked', target)
        : change.action === 'pause' ? supabase.rpc('pause_recurring_schedule_checked', target)
          : supabase.rpc('cancel_recurring_schedule_checked', target)
  const { error } = await request
  if (error) throw rejected(error, 'Could not update the schedule. Try again.')
}

export async function recordRecurringPayment(payment: RecurringPaymentRequest) {
  assertOnline()
  const shared = {
    p_request_id: payment.requestId,
    p_occurrence_id: payment.occurrenceId,
    p_amount: payment.amount,
    p_payment_date: payment.paymentDate,
    p_card_id: payment.cardId ?? undefined,
    p_wallet_id: payment.walletId ?? undefined,
    p_note: payment.note ?? undefined,
  }
  const { data, error } = payment.categoryId
    ? await supabase.rpc('record_recurring_expense_checked', { ...shared, p_category_id: payment.categoryId })
    : await supabase.rpc('record_recurring_repayment_checked', shared)
  if (error) throw rejected(error, 'Could not record the payment. Try again.')
  if (!data || typeof data !== 'object' || !('id' in data) || data.id !== payment.requestId) {
    throw new AppError('Payment not confirmed. Refresh and check Activity before trying again.')
  }
  return data
}

export async function fetchPaymentCandidates(occurrenceId: string): Promise<PaymentCandidate[]> {
  assertOnline(false)
  const { data, error } = await supabase.rpc('list_recurring_candidates_checked', { p_occurrence_id: occurrenceId })
  if (error) throw rejected(error, 'Could not load recorded payments.')
  return (data ?? []).map(row => ({
    ledgerId: row.ledger_id,
    description: row.description || 'Untitled payment',
    paymentDate: row.payment_date,
    amount: Number(row.amount),
    availableAmount: Number(row.available_amount),
    sourceName: row.source_name,
    categoryName: row.category_name,
    matchesSource: row.matches_source,
    matchesCategory: row.matches_category,
    matchesName: row.matches_name,
  }))
}

export async function linkRecurringPayment(link: { requestId: string, occurrenceId: string, ledgerId: string }) {
  assertOnline()
  const { error } = await supabase.rpc('link_recurring_payment_checked', {
    p_request_id: link.requestId, p_occurrence_id: link.occurrenceId, p_ledger_id: link.ledgerId,
  })
  if (error) throw rejected(error, 'Could not link this payment. Try again.')
}

const pageSize = 500

async function readAll<T extends { id: string }>(
  readPage: (cursor?: string) => PromiseLike<{ data: T[] | null, error: unknown }>,
) {
  const rows: T[] = []
  let cursor: string | undefined
  for (;;) {
    const { data, error } = await readPage(cursor)
    if (error || !data) throw AppError.from(error, 'Could not load recurring payments.')
    rows.push(...data)
    if (data.length < pageSize) return rows
    const next = data[data.length - 1].id
    if (cursor && next <= cursor) throw new AppError('Incomplete payment history. Refresh to try again.')
    cursor = next
  }
}

async function readSchedulesSnapshot(userId: string) {
  const plans = await readAll<PlanRow>(cursor => {
    const query = supabase.from('recurring_schedules')
      .select('*, debt:debts(provider_name, outstanding_amount, status)').retry(false)
      .eq('user_id', userId).order('id').limit(pageSize)
    return cursor ? query.gt('id', cursor) : query
  })
  const [rows, payments] = await Promise.all([
    readAll<Tables<'recurring_occurrences'>>(cursor => {
      const query = supabase.from('recurring_occurrences').select('*').retry(false)
        .eq('user_id', userId).order('id').limit(pageSize)
      return cursor ? query.gt('id', cursor) : query
    }),
    readAll<Tables<'recurring_payments'>>(cursor => {
      const query = supabase.from('recurring_payments').select('*').retry(false)
        .eq('user_id', userId).order('id').limit(pageSize)
      return cursor ? query.gt('id', cursor) : query
    }),
  ])
  return { plans, rows, payments }
}

const mapOccurrence = (row: Tables<'recurring_occurrences'>): RecurringOccurrence => ({
  id: row.id,
  scheduleId: row.schedule_id,
  sequence: row.sequence_no,
  dueDate: row.due_date,
  scheduledDate: row.scheduled_date,
  amount: Number(row.amount),
  paidAmount: Number(row.paid_amount),
  note: row.note,
  status: row.status as RecurringOccurrence['status'],
  isOverridden: row.is_overridden,
  skipReason: row.skip_reason as RecurringOccurrence['skipReason'],
  reopenedCount: row.reopened_count,
})

const mapPayment = (row: Tables<'recurring_payments'>): RecurringPayment => ({
  id: row.id,
  scheduleId: row.schedule_id,
  occurrenceId: row.occurrence_id,
  origin: row.origin as RecurringPayment['origin'],
  amount: Number(row.amount),
  appliedAmount: Number(row.applied_amount),
  paymentDate: row.payment_date,
  originalAmount: Number(row.original_amount),
  originalPaymentDate: row.original_payment_date,
  sourceName: row.source_name,
  note: row.note,
  status: row.status as RecurringPayment['status'],
  reversedAt: row.reversed_at,
  transactionId: row.transaction_id,
  debtPaymentId: row.debt_payment_id,
})

function groupBySchedule<T extends { scheduleId: string }>(items: T[]) {
  const groups = new Map<string, T[]>()
  for (const item of items) {
    const group = groups.get(item.scheduleId)
    if (group) group.push(item)
    else groups.set(item.scheduleId, [item])
  }
  return groups
}

export async function fetchRecurringSchedules(userId: string): Promise<RecurringSchedule[]> {
  assertOnline(false)
  for (let attempt = 0; attempt < 2; attempt++) {
    const { error } = await supabase.rpc('sync_recurring_occurrences_checked')
    if (error) throw AppError.from(error, 'Could not refresh payment dates.')

    const { payments, plans, rows } = await readSchedulesSnapshot(userId)
    const occurrences = groupBySchedule(rows.map(mapOccurrence))
    const history = groupBySchedule(payments.map(mapPayment))

    if (plans.some(plan => plan.status !== 'paused' && !occurrences.has(plan.id))) {
      if (attempt === 0) continue
      throw new AppError('Incomplete payment dates. Refresh to try again.')
    }

    return plans.map(plan => ({
      id: plan.id,
      name: plan.name,
      amount: Number(plan.amount),
      categoryId: plan.category_id,
      debtId: plan.debt_id,
      startDate: plan.start_date,
      intervalUnit: plan.interval_unit as IntervalUnit,
      intervalCount: plan.interval_count,
      endDate: plan.end_date,
      installmentCount: plan.installment_count,
      cardId: plan.card_id,
      walletId: plan.wallet_id,
      note: plan.note,
      reminderDays: plan.reminder_days,
      status: plan.status as RecurringStatus,
      pausedOn: plan.paused_on,
      version: plan.version,
      debt: plan.debt && {
        providerName: plan.debt.provider_name,
        outstandingAmount: Number(plan.debt.outstanding_amount),
        status: plan.debt.status,
      },
      occurrences: (occurrences.get(plan.id) ?? []).sort((a, b) => a.sequence - b.sequence),
      payments: (history.get(plan.id) ?? []).sort((a, b) => b.paymentDate.localeCompare(a.paymentDate) || b.id.localeCompare(a.id)),
    }))
  }

  throw new AppError('Incomplete payment dates. Refresh to try again.')
}
