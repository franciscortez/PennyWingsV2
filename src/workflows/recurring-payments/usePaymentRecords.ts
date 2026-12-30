import { useQuery } from '@tanstack/react-query'

import { fetchDebts } from '@/features/debts/api'
import { debtsKeys } from '@/features/debts/model'
import { useRecurringSchedules } from '@/features/recurring'
import { useResumeRefetch } from '@/shared/hooks/useResumeRefetch'

export function usePaymentRecords(userId: string) {
  const schedules = useRecurringSchedules(userId, { alwaysRefresh: false })
  const debts = useQuery({
    enabled: Boolean(userId),
    queryKey: [...debtsKeys.all(userId), 'all'],
    queryFn: () => fetchDebts('all'),
  })
  useResumeRefetch(debts.refetch, Boolean(userId))
  return { schedules, debts }
}
