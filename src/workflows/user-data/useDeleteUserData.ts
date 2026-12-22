import { useCallback, useContext } from 'react'
import { QueryClientContext } from '@tanstack/react-query'

import { useAuth } from '@/features/auth'
import { deleteAllUserData } from '@/features/profile/api'
import { invalidateAllFinancialCaches } from '@/workflows/financial-cache/invalidate-financial-caches'

export const useDeleteUserData = () => {
  const { user } = useAuth()
  const queryClient = useContext(QueryClientContext)
  const userId = user?.id

  return useCallback(async () => {
    await deleteAllUserData()

    if (queryClient && userId) {
      await invalidateAllFinancialCaches(queryClient, userId)
    }
  }, [queryClient, userId])
}
