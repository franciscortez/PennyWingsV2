import type { Tables } from '@/shared/api/database.types'

type PlanRow = Tables<'recurring_schedules'> & {
  debt: Pick<Tables<'debts'>, 'provider_name' | 'outstanding_amount' | 'status'> | null
}

const timestamp = '2026-10-01T00:00:00Z'

export function planRow(values: Partial<PlanRow> & { id: string }): PlanRow {
  const start = values.start_date ?? '2027-01-01'
  return {
    user_id: 'test-user-id', name: 'Cinema pass', amount: 549, category_id: 'cat-2', debt_id: null, debt: null,
    start_date: start, anchor_date: start, anchor_sequence: 1, interval_unit: 'month', interval_count: 1,
    end_date: null, installment_count: null, card_id: null, wallet_id: null, note: null, reminder_days: 3,
    status: 'active', paused_on: null, cancelled_at: null, version: 1, created_at: timestamp, updated_at: timestamp,
    ...values,
  }
}

export function occurrenceRow(
  values: Partial<Tables<'recurring_occurrences'>> & { id: string, schedule_id: string, due_date: string },
): Tables<'recurring_occurrences'> {
  return {
    user_id: 'test-user-id', sequence_no: 1, amount: 549, note: null, status: 'open', paid_amount: 0,
    scheduled_date: values.due_date, is_overridden: false, skipped_at: null, skip_reason: null, reopened_count: 0,
    ...values,
  }
}

export function paymentRow(
  values: Partial<Tables<'recurring_payments'>> & { id: string, schedule_id: string, occurrence_id: string },
): Tables<'recurring_payments'> {
  const amount = values.amount ?? 549
  const date = values.payment_date ?? '2027-01-01'
  return {
    user_id: 'test-user-id', transaction_id: null, debt_payment_id: null, ledger_id: values.id, origin: 'recorded',
    amount, applied_amount: amount, payment_date: date, original_amount: amount, original_payment_date: date,
    source_name: 'BDO Debit', card_id: null, wallet_id: null, category_id: null, note: null, status: 'completed',
    reversed_at: null, created_at: timestamp, ...values,
  }
}
