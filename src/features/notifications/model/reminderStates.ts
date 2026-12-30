import type { ReminderAction, ReminderRef, ReminderState } from './notifications.types'

export const reminderKey = ({ id, kind, revision }: ReminderRef) => `${kind}:${id}:${revision}`

export function applyReminderAction(states: ReminderState[], change: ReminderAction): ReminderState[] {
  const next = new Map(states.map(state => [reminderKey(state), state]))
  for (const { id, kind, revision } of change.items) {
    const key = reminderKey({ id, kind, revision })
    const state = next.get(key) ?? { id, kind, revision, read: false, dismissed: false, snoozedUntil: null }
    next.set(key, change.action === 'snooze' ? { ...state, read: false, dismissed: false, snoozedUntil: change.until }
      : change.action === 'dismiss' ? { ...state, read: true, dismissed: true }
        : change.action === 'restore' ? { ...state, dismissed: false, snoozedUntil: null }
          : { ...state, read: change.action === 'read' })
  }
  return [...next.values()]
}
