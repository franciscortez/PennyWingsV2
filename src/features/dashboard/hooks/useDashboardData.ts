import { useQuery } from '@tanstack/react-query'

import { dashboardKeys } from '@/features/dashboard/model/dashboard.keys'
import {
  emptyDashboardData,
  fetchDashboardData,
} from '@/features/dashboard/api/dashboard.service'

export function useDashboardData(userId: string | undefined, txLimit = 5) {
  const dashboardQuery = useQuery({
    enabled: Boolean(userId),
    queryFn: () =>
      userId ? fetchDashboardData(userId, txLimit) : emptyDashboardData,
    queryKey: dashboardKeys.data(userId ?? 'anonymous', txLimit),
  })

  const error =
    dashboardQuery.error instanceof Error
      ? dashboardQuery.error.message
      : dashboardQuery.error
        ? 'Unable to load dashboard data.'
        : null

  return {
    hasLoadedData: dashboardQuery.data !== undefined,
    ...(userId ? (dashboardQuery.data ?? emptyDashboardData) : emptyDashboardData),
    loading: userId ? dashboardQuery.isLoading : false,
    error: userId ? error : null,
  }
}
