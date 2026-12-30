import type { Database, Tables } from '@/shared/api/database.types'
import { supabase } from '@/shared/api/supabase'
import { assertOnline } from '@/shared/lib/connectivity'
import { AppError } from '@/shared/lib/errors'
import type { RecurringDraft, RecurringOccurrence, RecurringSchedule } from '@/features/recurring/model/recurring.types'

type CreateArgs = Database['public']['Functions']['create_recurring_schedule_checked']['Args']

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
  } as CreateArgs

  const { data, error } = await supabase.rpc('create_recurring_schedule_checked', args)
  if (error) {
    if (['23505', 'P0002'].includes(error.code)) {
      throw new AppError(error.message, { code: error.code, cause: error })
    }
    throw AppError.from(error, 'Could not save the schedule. Check the details and try again.')
  }
  if (data !== draft.id) throw new AppError('Schedule not confirmed. Refresh and check your schedules.')
  return data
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
  const plans = await readAll<Tables<'recurring_schedules'>>(cursor => {
    const query = supabase.from('recurring_schedules').select('*').retry(false)
      .eq('user_id', userId).order('id').limit(pageSize)
    return cursor ? query.gt('id', cursor) : query
  })
  const rows = await readAll<Tables<'recurring_occurrences'>>(cursor => {
    const query = supabase.from('recurring_occurrences').select('*').retry(false)
      .eq('user_id', userId).order('id').limit(pageSize)
    return cursor ? query.gt('id', cursor) : query
  })
  return { plans, rows }
}

export async function fetchRecurringSchedules(userId: string): Promise<RecurringSchedule[]> {
  assertOnline(false)
  for (let attempt = 0; attempt < 2; attempt++) {
    const { error } = await supabase.rpc('sync_recurring_occurrences_checked')
    if (error) throw AppError.from(error, 'Could not refresh payment dates.')

    const { plans, rows } = await readSchedulesSnapshot(userId)
    const bySchedule = new Map<string, RecurringOccurrence[]>()
    for (const row of rows) {
      const items = bySchedule.get(row.schedule_id) ?? []
      items.push({
        id: row.id,
        scheduleId: row.schedule_id,
        sequence: row.sequence_no,
        dueDate: row.due_date,
        amount: Number(row.amount),
        note: row.note,
      })
      bySchedule.set(row.schedule_id, items)
    }

    const missingOccurrences = plans.some(plan => (bySchedule.get(plan.id)?.length ?? 0) === 0)
    if (missingOccurrences) {
      if (attempt === 0) continue
      throw new AppError('Incomplete payment dates. Refresh to try again.')
    }

    return plans.map(plan => ({
      id: plan.id,
      name: plan.name,
      amount: Number(plan.amount),
      categoryId: plan.category_id,
      startDate: plan.start_date,
      cardId: plan.card_id,
      walletId: plan.wallet_id,
      note: plan.note,
      reminderDays: plan.reminder_days,
      occurrences: (bySchedule.get(plan.id) ?? []).sort((a, b) => a.sequence - b.sequence),
    }))
  }

  throw new AppError('Incomplete payment dates. Refresh to try again.')
}
