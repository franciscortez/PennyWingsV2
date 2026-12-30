import { useQuery } from '@tanstack/react-query'

import { fetchRecurringSchedules } from '@/features/recurring/api/recurring.service'
import { recurringKeys } from '@/features/recurring/model/recurring.keys'
import { useResumeRefetch } from '@/shared/hooks/useResumeRefetch'

export function useRecurringSchedules(userId: string, { alwaysRefresh = true } = {}) {
  const schedules = useQuery({
    queryKey: recurringKeys.all(userId),
    queryFn: () => fetchRecurringSchedules(userId),
    enabled: Boolean(userId),
    refetchOnMount: alwaysRefresh ? 'always' : true,
    refetchOnWindowFocus: false,
    refetchOnReconnect: 'always',
  })
  useResumeRefetch(schedules.refetch, Boolean(userId))
  return schedules
}
