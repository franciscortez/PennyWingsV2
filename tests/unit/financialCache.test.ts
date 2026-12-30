import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'

import {
  invalidateAccountCaches,
  invalidateAllFinancialCaches,
  invalidateDebtCaches,
  invalidateTransactionCaches,
} from '@/workflows/financial-cache/invalidate-financial-caches'
import { accountsKeys } from '@/features/accounts/model'
import { categoriesKeys } from '@/features/categories/model'
import { dashboardKeys } from '@/features/dashboard/model'
import { debtsKeys } from '@/features/debts/model'
import { notificationsKeys } from '@/features/notifications/model'
import { recurringKeys } from '@/features/recurring/model'
import { reportsKeys } from '@/features/reports/model'
import { sharedAccountKeys } from '@/features/shared-accounts/model/shared-accounts.keys'
import { transactionKeys } from '@/features/transactions/model'
import { monitoringKeys } from '@/workflows/financial-cache/monitoring.keys'

describe('financial cache invalidation', () => {
  it.each([
    ['an account', invalidateAccountCaches],
    ['a debt', invalidateDebtCaches],
    ['a transaction', invalidateTransactionCaches],
  ])('refreshes the affected user’s monitoring tabs after writing %s', async (_label, invalidate) => {
    const client = new QueryClient()
    const budgetKey = monitoringKeys.data('member-a', 'budgets')
    const goalKey = monitoringKeys.data('member-a', 'goals')
    const otherUserKey = monitoringKeys.data('member-b', 'budgets')

    try {
      for (const key of [budgetKey, goalKey, otherUserKey]) {
        client.setQueryData(key, [])
      }

      await invalidate(client, 'member-a')

      expect(client.getQueryState(budgetKey)?.isInvalidated).toBe(true)
      expect(client.getQueryState(goalKey)?.isInvalidated).toBe(true)
      expect(client.getQueryState(otherUserKey)?.isInvalidated).toBe(false)
    } finally {
      client.clear()
    }
  })

  it.each([
    ['a debt', invalidateDebtCaches],
    ['a transaction', invalidateTransactionCaches],
  ])('refreshes scheduled payments after writing %s', async (_label, invalidate) => {
    const client = new QueryClient()
    client.setQueryData(recurringKeys.all('member-a'), [])
    client.setQueryData(recurringKeys.all('member-b'), [])
    await invalidate(client, 'member-a')
    expect(client.getQueryState(recurringKeys.all('member-a'))?.isInvalidated).toBe(true)
    expect(client.getQueryState(recurringKeys.all('member-b'))?.isInvalidated).toBe(false)
    client.clear()
  })

  it.each([
    ['a debt', invalidateDebtCaches],
    ['a transaction', invalidateTransactionCaches],
  ])('does not hold up %s write while scheduled payments reload', async (_label, invalidate) => {
    const client = new QueryClient()
    const unsubscribe = new QueryObserver(client, {
      queryKey: recurringKeys.all('member-a'),
      queryFn: () => new Promise<never>(() => undefined),
    }).subscribe(() => undefined)
    await expect(invalidate(client, 'member-a')).resolves.toBeDefined()
    unsubscribe()
    client.clear()
  })

  it('invalidates every financial cache family for the user without affecting other users', async () => {
    const client = new QueryClient()
    const userKeys = [
      accountsKeys.all('member-a'),
      accountsKeys.archived('member-a'),
      transactionKeys.all('member-a'),
      debtsKeys.all('member-a'),
      debtsKeys.history('member-a'),
      debtsKeys.chargeQueries('member-a'),
      debtsKeys.paymentQueries('member-a'),
      categoriesKeys.all('member-a'),
      dashboardKeys.all('member-a'),
      reportsKeys.all('member-a'),
      recurringKeys.all('member-a'),
      recurringKeys.candidates('member-a', 'payment'),
      notificationsKeys.states('member-a'),
      monitoringKeys.data('member-a', 'budgets'),
      sharedAccountKeys.invites('bank_card', 'card-1'),
      sharedAccountKeys.members('bank_card', 'card-1'),
    ]
    const otherUserKey = accountsKeys.all('member-b')

    try {
      for (const key of [...userKeys, otherUserKey]) {
        client.setQueryData(key, [])
      }

      await invalidateAllFinancialCaches(client, 'member-a')

      for (const key of userKeys) {
        expect(client.getQueryState(key)?.isInvalidated).toBe(true)
      }
      expect(client.getQueryState(otherUserKey)?.isInvalidated).toBe(false)
    } finally {
      client.clear()
    }
  })
})
