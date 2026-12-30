import { supabase } from '@/shared/api/supabase'
import { assertOnline } from '@/shared/lib/connectivity'
import { AppError } from '@/shared/lib/errors'
import type { ReminderAction, ReminderState } from '@/features/notifications/model'

const pageSize = 500

export async function fetchReminderStates(userId: string): Promise<ReminderState[]> {
  assertOnline(false)
  const states: ReminderState[] = []
  let cursor: string | undefined
  for (;;) {
    let query = supabase.from('reminder_states')
      .select('id, occurrence_id, debt_id, revision, read_at, dismissed_at, snoozed_until').retry(false)
      .eq('user_id', userId).order('id').limit(pageSize)
    if (cursor) query = query.gt('id', cursor)
    const { data, error } = await query
    if (error) throw AppError.from(error, 'Could not load notifications.')
    for (const row of data) {
      const id = row.occurrence_id ?? row.debt_id
      if (!id) continue
      states.push({
        id,
        kind: row.occurrence_id ? 'occurrence' : 'debt',
        revision: row.revision,
        read: row.read_at !== null,
        dismissed: row.dismissed_at !== null,
        snoozedUntil: row.snoozed_until,
      })
    }
    if (data.length < pageSize) return states
    const next = data[data.length - 1].id
    if (cursor && next <= cursor) throw new AppError('Could not load every notification. Refresh to try again.')
    cursor = next
  }
}

export async function setReminderStates(change: ReminderAction) {
  assertOnline(false)
  for (let start = 0; start < change.items.length; start += pageSize) {
    const { error } = await supabase.rpc('set_reminder_states_checked', {
      p_items: change.items.slice(start, start + pageSize).map(({ id, kind, revision }) => ({ id, kind, revision })),
      p_action: change.action,
      p_until: change.action === 'snooze' ? change.until : undefined,
    })
    if (error) throw AppError.from(error, 'Could not update notifications. Try again.')
  }
}
