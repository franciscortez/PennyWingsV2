import { MutationCache, QueryClient } from '@tanstack/react-query'
import { assertOnline, handleWriteError } from '@/lib/connectivity'

import type { MonitoringTab, TransactionFilterType } from '@/types'

const cacheMinutes = 5

export const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onMutate: (_variables, mutation) => assertOnline(mutation.options.meta?.readOnly !== true),
    onError: (error, _variables, _result, mutation) => {
      if (mutation.options.meta?.readOnly !== true) handleWriteError(error)
    },
  }),
  defaultOptions: {
    mutations: { networkMode: 'always', retry: false },
    queries: {
      // Fail offline reads instead of pausing them for an automatic reconnect replay.
      networkMode: 'always',
      gcTime: 30 * 60 * 1000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      retry: (failureCount) => navigator.onLine && failureCount < 1,
      staleTime: cacheMinutes * 60 * 1000,
    },
  },
})

export const queryKeys = {
  accounts: (userId: string) => ['accounts', userId] as const,
  archivedAccounts: (userId: string) => ['accounts', userId, 'archived'] as const,
  categories: (userId: string) => ['categories', userId] as const,
  dashboard: (userId: string) => ['dashboard', userId] as const,
  dashboardData: (userId: string, txLimit: number) =>
    [...queryKeys.dashboard(userId), txLimit] as const,
  debts: (userId: string) => ['debts', userId] as const,
  debtHistory: (userId: string) => ['debtHistory', userId] as const,
  debtCharges: (userId: string, debtId?: string) =>
    ['debtCharges', userId, debtId ?? 'all'] as const,
  debtPayments: (userId: string, debtId?: string) =>
    ['debtPayments', userId, debtId ?? 'all'] as const,
  jointInvites: (resourceType: string, resourceId: string) =>
    ['jointInvites', resourceType, resourceId] as const,
  jointMembers: (resourceType: string, resourceId: string) =>
    ['jointMembers', resourceType, resourceId] as const,
  monitoring: (userId: string) => ['monitoring', userId] as const,
  monitoringData: (userId: string, tab: MonitoringTab) =>
    [...queryKeys.monitoring(userId), tab] as const,
  reports: (userId: string) => ['reports', userId] as const,
  dailySpending: (userId: string, month: string) =>
    [...queryKeys.reports(userId), 'daily', month] as const,
  transactions: (userId: string) => ['transactions', userId] as const,
  transactionsList: (
    userId: string,
    params: {
      page: number
      pageSize: number
      search: string
      type: TransactionFilterType
    },
  ) =>
    [
      ...queryKeys.transactions(userId),
      'list',
      params.page,
      params.pageSize,
      params.search,
      params.type,
    ] as const,
}
