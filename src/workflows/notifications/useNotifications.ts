import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { fetchDebts } from '@/features/debts/api'
import { debtsKeys } from '@/features/debts/model'
import { fetchReminderStates, setReminderStates } from '@/features/notifications/api'
import {
  applyReminderAction,
  notificationsKeys,
  type ReminderAction,
  type ReminderState,
} from '@/features/notifications/model'
import { useRecurringSchedules } from '@/features/recurring'
import { useFinancialDate } from '@/shared/hooks/useFinancialDate'
import { useResumeRefetch } from '@/shared/hooks/useResumeRefetch'
import { deriveReminders, splitReminders } from './reminders'

export function useNotifications(userId: string) {
  const client = useQueryClient()
  const today = useFinancialDate()
  const enabled = Boolean(userId)
  const schedules = useRecurringSchedules(userId, { alwaysRefresh: false })
  const debts = useQuery({
    enabled,
    queryKey: [...debtsKeys.all(userId), 'all'],
    queryFn: () => fetchDebts('all'),
  })
  const stateKey = notificationsKeys.states(userId)
  const states = useQuery({ enabled, queryKey: stateKey, queryFn: () => fetchReminderStates(userId) })
  useResumeRefetch(debts.refetch, enabled)
  useResumeRefetch(states.refetch, enabled)

  const update = useMutation({
    mutationKey: stateKey,
    meta: { readOnly: true },
    scope: { id: `reminders-${userId}` },
    mutationFn: setReminderStates,
    onMutate: async (change: ReminderAction) => {
      await client.cancelQueries({ queryKey: stateKey })
      const previous = client.getQueryData<ReminderState[]>(stateKey)
      if (previous) client.setQueryData(stateKey, applyReminderAction(previous, change))
      return { previous }
    },
    onError: (_error, _change, context) => {
      if (context?.previous) client.setQueryData(stateKey, context.previous)
    },
    onSettled: () => {
      if (client.isMutating({ mutationKey: stateKey }) === 1) return client.invalidateQueries({ queryKey: stateKey })
    },
  })

  const ready = schedules.data !== undefined && debts.data !== undefined && states.data !== undefined
  const views = useMemo(
    () => splitReminders(ready ? deriveReminders(schedules.data, debts.data, states.data, today) : []),
    [debts.data, ready, schedules.data, states.data, today],
  )
  const queries = [schedules, debts, states]

  return {
    error: queries.find(query => query.isError)?.error ?? null,
    ready,
    refreshing: queries.some(query => query.isFetching),
    retry: () => Promise.all(queries.map(query => query.refetch())),
    today,
    unreadCount: ready ? views.unread.length : 0,
    update,
    views,
  }
}
