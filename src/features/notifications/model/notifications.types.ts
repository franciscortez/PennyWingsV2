export type ReminderKind = 'occurrence' | 'debt'

export type ReminderRef = { kind: ReminderKind, id: string, revision: string }

export type ReminderState = ReminderRef & {
  read: boolean
  dismissed: boolean
  snoozedUntil: string | null
}

export type ReminderAction =
  | { action: 'read' | 'unread' | 'dismiss' | 'restore', items: ReminderRef[] }
  | { action: 'snooze', items: ReminderRef[], until: string }
