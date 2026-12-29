import { useCallback } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'

import { useAccountsQuery } from '@/features/accounts'
import { useBudgetMutations } from '@/features/budgets'
import { useGoalMutations } from '@/features/goals'
import { monitoringKeys, type MonitoringTab } from '@/workflows/financial-cache/monitoring.keys'
import { invalidateMonitoringCaches } from '@/workflows/financial-cache/invalidate-financial-caches'

import { emptyMonitoringData, loadMonitoringData } from './load-monitoring'

export function useMonitoringData(
  userId: string | undefined,
  tab: MonitoringTab,
) {
  const queryClient = useQueryClient()

  const monitoringQuery = useQuery({
    enabled: Boolean(userId),
    queryFn: () => (userId ? loadMonitoringData(userId) : emptyMonitoringData),
    queryKey: monitoringKeys.data(userId ?? 'anonymous', tab),
  })

  const accountsQuery = useAccountsQuery(userId)

  const refreshMonitoringCaches = useCallback(async () => {
    if (!userId) {
      return
    }

    await invalidateMonitoringCaches(queryClient, userId)
  }, [queryClient, userId])

  const budgets = useBudgetMutations(userId, refreshMonitoringCaches)
  const goals = useGoalMutations(userId, refreshMonitoringCaches)

  const monitoringError =
    monitoringQuery.error instanceof Error
      ? monitoringQuery.error.message
      : monitoringQuery.error
        ? 'Unable to load monitoring data.'
        : null
  const accountsError =
    accountsQuery.error instanceof Error
      ? accountsQuery.error.message
      : accountsQuery.error
        ? 'Unable to load account options.'
        : null
  const data = monitoringQuery.data ?? emptyMonitoringData
  const accounts = accountsQuery.data?.accounts ?? []

  return {
    ...data,
    hasLoadedData: monitoringQuery.data !== undefined,
    accounts,
    addBudget: budgets.addBudget,
    addGoal: goals.addGoal,
    deletingId: budgets.deletingId ?? goals.deletingId,
    editBudget: budgets.editBudget,
    editGoal: goals.editGoal,
    error: userId ? (monitoringError ?? accountsError) : null,
    loading: userId ? monitoringQuery.isLoading : false,
    optionsLoading: userId ? accountsQuery.isLoading : false,
    optionsUnavailable: accountsQuery.isError && !accountsQuery.data,
    removeBudget: budgets.removeBudget,
    removeGoal: goals.removeGoal,
    saving: budgets.saving || goals.saving,
  }
}
