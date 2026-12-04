import { useQuery } from '@tanstack/react-query'

import { reportsKeys } from '@/features/reports/model/reports.keys'
import { fetchMonthlyReports } from '@/features/reports/api/reports.service'

export function useReportsData(userId: string | undefined) {
  const reportsKey = reportsKeys.all(userId ?? 'anonymous')

  const reportsQuery = useQuery({
    enabled: Boolean(userId),
    queryFn: () => (userId ? fetchMonthlyReports(userId) : []),
    queryKey: reportsKey,
  })

  const error =
    reportsQuery.error instanceof Error
      ? reportsQuery.error.message
      : reportsQuery.error
        ? 'Unable to load monthly reports.'
        : null

  return {
    hasLoadedData: reportsQuery.data !== undefined,
    error: userId ? error : null,
    loading: userId ? reportsQuery.isLoading : false,
    reports: reportsQuery.data ?? [],
  }
}
