import type { QueryClient } from '@tanstack/react-query'

import { accountsKeys } from '@/features/accounts/model'
import { categoriesKeys } from '@/features/categories/model'
import { dashboardKeys } from '@/features/dashboard/model'
import { notificationsKeys } from '@/features/notifications/model'
import { recurringKeys } from '@/features/recurring/model'
import { reportsKeys } from '@/features/reports/model'
import { monitoringKeys } from '@/workflows/financial-cache/monitoring.keys'
import { transactionKeys } from '@/features/transactions/model'
import { debtsKeys } from '@/features/debts/model'

const refreshRecurringInBackground = (queryClient: QueryClient, userId: string) => {
  void queryClient.invalidateQueries({ queryKey: recurringKeys.all(userId) })
  void queryClient.invalidateQueries({ queryKey: recurringKeys.candidateQueries(userId) })
}

export const invalidateAccountCaches = (
  queryClient: QueryClient,
  userId: string,
) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: accountsKeys.all(userId) }),
    queryClient.invalidateQueries({
      queryKey: accountsKeys.archived(userId),
    }),
    queryClient.invalidateQueries({ queryKey: dashboardKeys.all(userId) }),
    queryClient.invalidateQueries({ queryKey: reportsKeys.all(userId) }),
    queryClient.invalidateQueries({ queryKey: monitoringKeys.all(userId) }),
  ])

export const invalidateMonitoringCaches = (
  queryClient: QueryClient,
  userId: string,
) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: monitoringKeys.all(userId) }),
    queryClient.invalidateQueries({ queryKey: dashboardKeys.all(userId) }),
  ])

export const invalidateTransactionCaches = (
  queryClient: QueryClient,
  userId: string,
) => {
  refreshRecurringInBackground(queryClient, userId)
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: transactionKeys.all(userId) }),
    queryClient.invalidateQueries({ queryKey: accountsKeys.all(userId) }),
    queryClient.invalidateQueries({ queryKey: dashboardKeys.all(userId) }),
    queryClient.invalidateQueries({ queryKey: reportsKeys.all(userId) }),
    queryClient.invalidateQueries({ queryKey: monitoringKeys.all(userId) }),
  ])
}

export const invalidateDebtCaches = (
  queryClient: QueryClient,
  userId: string,
) => {
  refreshRecurringInBackground(queryClient, userId)
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: transactionKeys.all(userId) }),
    queryClient.invalidateQueries({ queryKey: debtsKeys.all(userId) }),
    queryClient.invalidateQueries({ queryKey: debtsKeys.history(userId) }),
    queryClient.invalidateQueries({ queryKey: debtsKeys.chargeQueries(userId) }),
    queryClient.invalidateQueries({ queryKey: debtsKeys.paymentQueries(userId) }),
    queryClient.invalidateQueries({ queryKey: accountsKeys.all(userId) }),
    queryClient.invalidateQueries({ queryKey: dashboardKeys.all(userId) }),
    queryClient.invalidateQueries({ queryKey: reportsKeys.all(userId) }),
    queryClient.invalidateQueries({ queryKey: monitoringKeys.all(userId) }),
  ])
}

export const invalidateAllFinancialCaches = (
  queryClient: QueryClient,
  userId: string,
) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: accountsKeys.all(userId) }),
    queryClient.invalidateQueries({ queryKey: accountsKeys.archived(userId) }),
    queryClient.invalidateQueries({ queryKey: transactionKeys.all(userId) }),
    queryClient.invalidateQueries({ queryKey: debtsKeys.all(userId) }),
    queryClient.invalidateQueries({ queryKey: debtsKeys.history(userId) }),
    queryClient.invalidateQueries({ queryKey: debtsKeys.chargeQueries(userId) }),
    queryClient.invalidateQueries({ queryKey: debtsKeys.paymentQueries(userId) }),
    queryClient.invalidateQueries({ queryKey: categoriesKeys.all(userId) }),
    queryClient.invalidateQueries({ queryKey: dashboardKeys.all(userId) }),
    queryClient.invalidateQueries({ queryKey: reportsKeys.all(userId) }),
    queryClient.invalidateQueries({ queryKey: monitoringKeys.all(userId) }),
    queryClient.invalidateQueries({ queryKey: ['jointInvites'] }),
    queryClient.invalidateQueries({ queryKey: ['jointMembers'] }),
    queryClient.invalidateQueries({ queryKey: recurringKeys.all(userId) }),
    queryClient.invalidateQueries({ queryKey: recurringKeys.candidateQueries(userId) }),
    queryClient.invalidateQueries({ queryKey: notificationsKeys.states(userId) }),
  ])
