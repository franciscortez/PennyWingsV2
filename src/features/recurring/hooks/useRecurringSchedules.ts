import { useEffect, useRef } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { createRecurringSchedule, fetchRecurringSchedules } from '@/features/recurring/api/recurring.service'
import { useFinancialDate } from '@/shared/hooks/useFinancialDate'
import { handleWriteError } from '@/shared/lib/connectivity'

const schedulesKey = (userId: string) => ['recurring', userId] as const

export function useRecurringSchedules(userId: string) {
  const today = useFinancialDate()
  const previousDate = useRef(today)
  const schedules = useQuery({
    queryKey: schedulesKey(userId),
    queryFn: () => fetchRecurringSchedules(userId),
    enabled: Boolean(userId),
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: 'always',
  })

  const { refetch } = schedules
  useEffect(() => {
    if (!userId) return
    const resume = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void refetch({ cancelRefetch: false })
      }
    }
    document.addEventListener('visibilitychange', resume)
    window.addEventListener('pageshow', resume)
    window.addEventListener('focus', resume)
    return () => {
      document.removeEventListener('visibilitychange', resume)
      window.removeEventListener('pageshow', resume)
      window.removeEventListener('focus', resume)
    }
  }, [refetch, userId])

  useEffect(() => {
    if (previousDate.current === today) return
    previousDate.current = today
    if (userId && navigator.onLine) {
      void refetch({ cancelRefetch: false })
    }
  }, [refetch, today, userId])

  return schedules
}

export function useCreateRecurringSchedule(userId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: createRecurringSchedule,
    onError: handleWriteError,
    onSuccess: () => client.invalidateQueries({ queryKey: schedulesKey(userId) }),
  })
}
