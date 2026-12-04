import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'

import {
  invalidateAccountCaches,
  invalidateDebtCaches,
  invalidateTransactionCaches,
} from '@/workflows/financial-cache/invalidate-financial-caches'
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
})
